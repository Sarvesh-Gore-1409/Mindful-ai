package com.mindfulstep.backend.integration;

import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.sql.Connection;

import static org.assertj.core.api.Assertions.assertThat;

@Tag("integration")
@SpringBootTest
@ActiveProfiles("integration")
class DataSourceConfigurationIntegrationTest {

    @Autowired
    private DataSource dataSource;

    @Test
    void dataSourceIsHikariAndAcquiresConnection() throws Exception {
        assertThat(dataSource).isInstanceOf(HikariDataSource.class);
        HikariDataSource hikari = (HikariDataSource) dataSource;
        assertThat(hikari.getPoolName()).isEqualTo("MindfulStepTestHikariPool");

        try (Connection connection = hikari.getConnection()) {
            assertThat(connection.isValid(2)).isTrue();
        }
    }
}
