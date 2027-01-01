package com.mindfulstep.backend.common.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.nullValue;
import static org.assertj.core.api.Assertions.assertThat;
import org.slf4j.MDC;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HealthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void healthEndpointReturnsSuccess() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.success").value(true))
            .andExpect(jsonPath("$.message").value("MindfulStep AI backend is running"))
            .andExpect(jsonPath("$.data.application").value("MindfulStep AI"))
            .andExpect(jsonPath("$.data.service").value("Backend"))
            .andExpect(jsonPath("$.data.status").value("UP"))
            .andExpect(jsonPath("$.data.version").value("0.1.0"))
            .andExpect(jsonPath("$.timestamp").exists());
    }

    @Test
    void correlationValidatesIncomingIdAndClearsLoggingContext() throws Exception {
        mockMvc.perform(get("/api/v1/health").header("X-Request-ID", "client-id"))
            .andExpect(header().string("X-Request-ID", "client-id"))
            .andExpect(jsonPath("$.requestId").value("client-id"));
        var generated = mockMvc.perform(get("/api/v1/health").header("X-Request-ID", "invalid id"))
            .andReturn().getResponse().getHeader("X-Request-ID");
        assertThat(generated).matches("[a-f0-9-]{36}");
        assertThat(MDC.get("requestId")).isNull();
    }

    @Test
    void diagnosticEndpointsAreRestrictedOutsideDev() throws Exception {
        for (String route : new String[] {"/api/v1/system/info", "/api/v1/system/readiness",
                "/api/v1/ai/status", "/api/v1/ai/info"}) {
            mockMvc.perform(get(route).header("X-Request-ID", "restricted"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"))
                .andExpect(jsonPath("$.requestId").value("restricted"));
        }
    }

    @Test
    void actuatorHealthIsAccessible() throws Exception {
        mockMvc.perform(get("/actuator/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void sensitiveActuatorEnvIsDenied() throws Exception {
        mockMvc.perform(get("/actuator/env"))
            .andExpect(status().isForbidden());
    }

    @Test
    void unapprovedEndpointIsDenied() throws Exception {
        mockMvc.perform(get("/api/v1/private"))
            .andExpect(status().isForbidden());
    }

    @Test
    void unauthorizedPostIsDenied() throws Exception {
        mockMvc.perform(post("/api/v1/health"))
            .andExpect(status().isForbidden());
    }

    @Test
    void approvedCorsOriginIsAllowed() throws Exception {
        mockMvc.perform(get("/api/v1/health")
                .header(HttpHeaders.ORIGIN, "http://localhost:5173"))
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"));
    }

    @Test
    void unapprovedCorsOriginIsRejected() throws Exception {
        mockMvc.perform(get("/api/v1/health")
                .header(HttpHeaders.ORIGIN, "https://untrusted.example"))
            .andExpect(status().isForbidden())
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, nullValue()));
    }

    @Test
    void validCorsPreflightSucceeds() throws Exception {
        mockMvc.perform(options("/api/v1/health")
                .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "X-Request-ID"))
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"));
    }
}
