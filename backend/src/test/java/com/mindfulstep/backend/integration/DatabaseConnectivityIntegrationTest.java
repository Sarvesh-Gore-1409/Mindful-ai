package com.mindfulstep.backend.integration;

import com.mindfulstep.backend.common.service.DatabaseHealthService;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.health.actuate.endpoint.HealthEndpoint;
import org.springframework.boot.health.contributor.Status;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@Tag("integration")
@SpringBootTest
@ActiveProfiles("integration")
class DatabaseConnectivityIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DatabaseHealthService databaseHealthService;

    @Autowired
    private HealthEndpoint healthEndpoint;

    @Test
    void databaseConnectivitySelectOneSucceeds() {
        Integer result = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        assertThat(result).isEqualTo(1);
        assertThat(databaseHealthService.isDatabaseAvailable()).isTrue();
    }

    @Test
    void activeDatabaseIsIsolatedTestDatabase() {
        String dbName = jdbcTemplate.queryForObject("SELECT DATABASE()", String.class);
        assertThat(dbName).isEqualTo("mindfulstep_test_db");
    }

    @Test
    void actuatorHealthReportsUpWithDatabase() {
        assertThat(healthEndpoint.health().getStatus()).isEqualTo(Status.UP);
    }
}
