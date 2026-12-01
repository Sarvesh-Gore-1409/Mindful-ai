package com.mindfulstep.backend.common.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.nullValue;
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
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"));
    }
}
