package com.mindfulstep.backend.ai;

import static com.mindfulstep.backend.ai.AiServiceException.Failure.*;

import com.mindfulstep.backend.common.filter.RequestCorrelationFilter;
import java.io.IOException;
import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.InvalidMediaTypeException;
import org.springframework.http.MediaType;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.ResourceAccessException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

public class AiServiceClient {
    private static final Logger log = LoggerFactory.getLogger(AiServiceClient.class);
    private static final int MAX_BODY_SIZE = 16 * 1024;
    private static final Set<String> ENVIRONMENTS = Set.of("development", "test", "staging", "production");

    private final RestClient rest;
    private final ObjectMapper json;
    private final AiServiceException.Failure configurationFailure;

    AiServiceClient(RestClient rest, ObjectMapper json, AiServiceException.Failure configurationFailure) {
        this.rest = rest;
        this.json = json;
        this.configurationFailure = configurationFailure;
    }

    public AiServiceResponse.Status status() {
        return request(AiServiceRequest.HEALTH, data -> new AiServiceResponse.Status(
            requiredText(data, "application", 100),
            expectedText(data, "service", "ai-service"),
            expectedText(data, "status", "UP"),
            requiredText(data, "version", 32)));
    }

    public AiServiceResponse.Info info() {
        return request(AiServiceRequest.INFO, data -> {
            String environment = requiredText(data, "environment", 16);
            if (!ENVIRONMENTS.contains(environment)) throw new AiServiceException(INVALID_RESPONSE);
            return new AiServiceResponse.Info(requiredText(data, "serviceName", 100),
                requiredText(data, "version", 32), environment,
                expectedText(data, "apiVersion", "v1"), expectedText(data, "status", "AVAILABLE"));
        });
    }

    private <T> T request(AiServiceRequest operation, Function<JsonNode, T> decode) {
        if (configurationFailure != null) throw new AiServiceException(configurationFailure);
        String currentId = MDC.get(RequestCorrelationFilter.MDC_KEY);
        String requestId = currentId == null ? UUID.randomUUID().toString() : currentId;
        long started = System.nanoTime();
        String outcome = "OK";
        try {
            return rest.get().uri(operation.path)
                .header(RequestCorrelationFilter.HEADER, requestId)
                .exchange((request, response) -> decode.apply(readData(response, requestId)));
        } catch (AiServiceException ex) {
            outcome = ex.failure.code;
            throw ex;
        } catch (ResourceAccessException ex) {
            var failure = transportFailure(ex);
            outcome = failure.code;
            throw new AiServiceException(failure);
        } catch (RestClientException ex) {
            outcome = INVALID_RESPONSE.code;
            throw new AiServiceException(INVALID_RESPONSE);
        } finally {
            boolean success = "OK".equals(outcome);
            (success ? log.atDebug() : log.atWarn())
                .addKeyValue("requestId", requestId)
                .addKeyValue("operation", operation.name())
                .addKeyValue("outcome", outcome)
                .addKeyValue("durationMs", TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started))
                .log("AI service request completed");
        }
    }

    private JsonNode readData(ClientHttpResponse response, String requestId) {
        byte[] body;
        try {
            int statusCode = response.getStatusCode().value();
            if (statusCode == 401 || statusCode == 403) throw new AiServiceException(AUTH_REJECTED);
            if (statusCode >= 500) throw new AiServiceException(UNAVAILABLE);
            if (statusCode != 200) throw new AiServiceException(INVALID_RESPONSE);
            MediaType contentType = response.getHeaders().getContentType();
            if (contentType == null || !MediaType.APPLICATION_JSON.isCompatibleWith(contentType)
                    || !requestId.equals(response.getHeaders().getFirst(RequestCorrelationFilter.HEADER))) {
                throw new AiServiceException(INVALID_RESPONSE);
            }
            body = response.getBody().readNBytes(MAX_BODY_SIZE + 1);
        } catch (IOException ex) {
            throw new AiServiceException(transportFailure(ex));
        } catch (InvalidMediaTypeException ex) {
            throw new AiServiceException(INVALID_RESPONSE);
        }
        if (body.length == 0 || body.length > MAX_BODY_SIZE) throw new AiServiceException(INVALID_RESPONSE);

        try {
            JsonNode envelope = json.reader()
                .with(tools.jackson.databind.DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                .readTree(body);
            if (envelope == null || !envelope.path("success").isBoolean()
                    || !envelope.path("success").asBoolean() || envelope.hasNonNull("errorCode")
                    || !envelope.path("data").isObject()) {
                throw new AiServiceException(INVALID_RESPONSE);
            }
            expectedText(envelope, "requestId", requestId);
            requiredText(envelope, "message", 256);
            OffsetDateTime.parse(requiredText(envelope, "timestamp", 64));
            return envelope.path("data");
        } catch (JacksonException | DateTimeParseException ex) {
            throw new AiServiceException(INVALID_RESPONSE);
        }
    }

    private static AiServiceException.Failure transportFailure(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SocketTimeoutException || cause instanceof HttpTimeoutException) return TIMEOUT;
        }
        return UNAVAILABLE;
    }

    private static String requiredText(JsonNode node, String field, int maxLength) {
        JsonNode value = node.path(field);
        if (!value.isString()) throw new AiServiceException(INVALID_RESPONSE);
        String text = value.asString();
        if (text.isBlank() || text.length() > maxLength) throw new AiServiceException(INVALID_RESPONSE);
        return text;
    }

    private static String expectedText(JsonNode node, String field, String expected) {
        String value = requiredText(node, field, expected.length());
        if (!expected.equals(value)) throw new AiServiceException(INVALID_RESPONSE);
        return value;
    }
}
