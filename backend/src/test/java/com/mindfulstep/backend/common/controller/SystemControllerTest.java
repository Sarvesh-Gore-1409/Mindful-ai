package com.mindfulstep.backend.common.controller;

import com.mindfulstep.backend.common.service.DatabaseHealthService;
import com.mindfulstep.backend.common.service.DatabaseHealthService.DatabaseStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"debug=false", "spring.flyway.enabled=false"})
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "test"})
class SystemControllerTest {
    @Autowired private MockMvc mvc;
    @MockitoBean private DatabaseHealthService database;

    @Test
    void readinessReportsDatabaseOutageAndRecoveryWithoutAffectingLiveness() throws Exception {
        when(database.check()).thenReturn(DatabaseStatus.DOWN, DatabaseStatus.UP);
        mvc.perform(get("/api/v1/system/readiness").header("X-Request-ID", "database-check"))
            .andExpect(status().isServiceUnavailable())
            .andExpect(header().string("X-Request-ID", "database-check"))
            .andExpect(jsonPath("$.requestId").value("database-check"))
            .andExpect(jsonPath("$.success").value(false))
            .andExpect(jsonPath("$.errorCode").value("DATABASE_UNAVAILABLE"))
            .andExpect(jsonPath("$.data.application").value("UP"))
            .andExpect(jsonPath("$.data.database").value("DOWN"))
            .andExpect(jsonPath("$.data.status").value("NOT_READY"));

        mvc.perform(get("/api/v1/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("UP"));

        mvc.perform(get("/api/v1/system/readiness"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.success").value(true))
            .andExpect(jsonPath("$.data.status").value("READY"))
            .andExpect(jsonPath("$.data.database").value("UP"));
    }

    @Test
    void infoReturnsOnlyConfiguredPublicMetadata() throws Exception {
        mvc.perform(get("/api/v1/system/info"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.applicationName").value("mindfulstep-backend"))
            .andExpect(jsonPath("$.data.apiVersion").value("v1"))
            .andExpect(jsonPath("$.data.length()").value(3));
    }
}
