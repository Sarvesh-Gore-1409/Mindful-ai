package com.mindfulstep.backend.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ForkJoinPool;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "test"})
class AiServiceIntegrationTest {
    private static final String KEY = "synthetic-integration-key";
    private static final String REQUEST_ID = "ai-diagnostic-01";
    private static final HttpServer SERVER = startServer();
    private static final AtomicReference<String> MODE = new AtomicReference<>("normal");

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry config) {
        config.add("app.ai-service.base-url", () -> "http://127.0.0.1:" + SERVER.getAddress().getPort());
        config.add("app.ai-service.api-key", () -> KEY);
        config.add("app.ai-service.read-timeout-ms", () -> 400);
    }

    @BeforeEach
    void healthy() {
        MODE.set("normal");
    }

    @AfterAll
    static void stopServer() {
        SERVER.stop(0);
    }

    @Test
    void forwardsBackendKeyAndRequestIdAndReturnsOnlyContractFields() throws Exception {
        mvc.perform(get("/api/v1/ai/status").header("X-Request-ID", REQUEST_ID)
                .header("X-AI-Service-Key", "ignored-caller-supplied-value"))
            .andExpect(status().isOk())
            .andExpect(header().string("X-Request-ID", REQUEST_ID))
            .andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(jsonPath("$.requestId").value(REQUEST_ID))
            .andExpect(jsonPath("$.data.status").value("UP"))
            .andExpect(jsonPath("$.data.service").value("ai-service"));
        mvc.perform(get("/api/v1/ai/info").header("X-Request-ID", REQUEST_ID))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.serviceName").value("mindfulstep-ai-service"))
            .andExpect(jsonPath("$.data.apiKey").doesNotExist());
    }

    @Test
    void mapsUpstreamRejectionWithoutDisclosingItsBody() throws Exception {
        MODE.set("unauthorized");
        var response = mvc.perform(get("/api/v1/ai/info"))
            .andExpect(status().isBadGateway())
            .andExpect(jsonPath("$.errorCode").value("AI_SERVICE_AUTH_REJECTED"))
            .andReturn().getResponse();
        assertThat(response.getContentAsString()).doesNotContain(KEY);
    }

    @Test
    void rejectsMalformedJsonAndMismatchedCorrelation() throws Exception {
        for (String mode : new String[] {"invalid-json", "invalid-schema", "wrong-id", "redirect"}) {
            MODE.set(mode);
            mvc.perform(get("/api/v1/ai/status"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.errorCode").value("AI_SERVICE_INVALID_RESPONSE"));
        }
    }

    @Test
    void slowUpstreamProducesGatewayTimeoutWithoutAffectingSpringLiveness() throws Exception {
        MODE.set("timeout");
        mvc.perform(get("/api/v1/ai/status"))
            .andExpect(status().isGatewayTimeout())
            .andExpect(jsonPath("$.errorCode").value("AI_SERVICE_TIMEOUT"));
        mvc.perform(get("/api/v1/health")).andExpect(status().isOk());
    }

    @Test
    void mapsConnectionTimeoutAndUnreachableHost() throws Exception {
        var timedOut = RestClient.builder().baseUrl("http://127.0.0.1")
            .requestFactory((uri, method) -> { throw new SocketTimeoutException("connect timed out"); })
            .build();
        assertThatThrownBy(() -> new AiServiceClient(timedOut, json, null).status())
            .isInstanceOfSatisfying(AiServiceException.class,
                ex -> assertThat(ex.failure).isEqualTo(AiServiceException.Failure.TIMEOUT));

        HttpServer stopped = startServer();
        String local = "http://127.0.0.1:" + stopped.getAddress().getPort();
        stopped.stop(0);
        var unavailable = new AiServiceConfig().aiServiceClient(true, local, 300, 400, KEY, json);
        assertThatThrownBy(unavailable::status)
            .isInstanceOfSatisfying(AiServiceException.class,
                ex -> assertThat(ex.failure).isEqualTo(AiServiceException.Failure.UNAVAILABLE));
    }

    @Test
    void disabledOrMissingKeyAvoidsAnUpstreamRequest() {
        var config = new AiServiceConfig();
        assertThatThrownBy(() -> config.aiServiceClient(false, "", 0, 0, "", json).status())
            .isInstanceOfSatisfying(AiServiceException.class,
                ex -> assertThat(ex.failure).isEqualTo(AiServiceException.Failure.DISABLED));
        assertThatThrownBy(() -> config.aiServiceClient(true, "http://127.0.0.1", 300, 400, "", json).status())
            .isInstanceOfSatisfying(AiServiceException.class,
                ex -> assertThat(ex.failure).isEqualTo(AiServiceException.Failure.NOT_CONFIGURED));
    }

    private static HttpServer startServer() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/api/v1/health", exchange -> handle(exchange, false));
            server.createContext("/api/v1/info", exchange -> handle(exchange, true));
            server.setExecutor(ForkJoinPool.commonPool());
            server.start();
            return server;
        } catch (IOException ex) {
            throw new IllegalStateException("Could not start the test upstream", ex);
        }
    }

    private static void handle(HttpExchange exchange, boolean info) throws IOException {
        try (exchange) {
            String mode = MODE.get();
            if (!KEY.equals(exchange.getRequestHeaders().getFirst("X-AI-Service-Key")) || "unauthorized".equals(mode)) {
                respond(exchange, 401, KEY);
                return;
            }
            String requestId = exchange.getRequestHeaders().getFirst("X-Request-ID");
            exchange.getResponseHeaders().set("X-Request-ID", "wrong-id".equals(mode) ? "incorrect" : requestId);
            if ("redirect".equals(mode)) {
                exchange.getResponseHeaders().set("Location", "/api/v1/info");
                respond(exchange, 302, "");
                return;
            }
            if ("timeout".equals(mode)) {
                try {
                    Thread.sleep(1200);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
            String data = info
                ? """
                    {"serviceName":"mindfulstep-ai-service","version":"0.1.0","environment":"test",
                     "apiVersion":"v1","status":"AVAILABLE","apiKey":"ignored"}
                    """
                : """
                    {"application":"MindfulStep AI","service":"ai-service","version":"0.1.0","status":"UP"}
                    """;
            String body = """
                {"success":true,"message":"Operational","timestamp":"2026-12-08T09:00:00Z","requestId":"%s","data":%s}
                """.formatted(requestId, "invalid-schema".equals(mode) ? "{}" : data);
            respond(exchange, 200, "invalid-json".equals(mode) ? "<invalid>" : body);
        }
    }

    private static void respond(HttpExchange exchange, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
    }
}
