package com.mindfulstep.backend.integration;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;

@Tag("integration")
@SpringBootTest
@ActiveProfiles("integration")
class DatabaseTransactionIntegrationTest {

    @Autowired
    private JdbcTemplate runtimeJdbcTemplate;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Value("${spring.datasource.url}")
    private String testUrl;

    @Value("${spring.flyway.user}")
    private String migratorUser;

    @Value("${spring.flyway.password}")
    private String migratorPassword;

    @Test
    void crudAndTransactionRollbackWorkOnIsolatedTable() {
        JdbcTemplate migratorJdbc = new JdbcTemplate(
            new DriverManagerDataSource(testUrl, migratorUser, migratorPassword)
        );
        String table = "step5_tx_verify_tmp";
        migratorJdbc.execute("CREATE TABLE IF NOT EXISTS " + table + " (id INT PRIMARY KEY, label VARCHAR(50))");

        try {
            runtimeJdbcTemplate.update("INSERT INTO " + table + " (id, label) VALUES (?, ?)", 1, "initial");
            assertThat(runtimeJdbcTemplate.queryForObject(
                "SELECT label FROM " + table + " WHERE id = 1", String.class)).isEqualTo("initial");

            runtimeJdbcTemplate.update("UPDATE " + table + " SET label = ? WHERE id = 1", "updated");
            assertThat(runtimeJdbcTemplate.queryForObject(
                "SELECT label FROM " + table + " WHERE id = 1", String.class)).isEqualTo("updated");

            TransactionTemplate tx = new TransactionTemplate(transactionManager);
            tx.executeWithoutResult(status -> {
                runtimeJdbcTemplate.update("INSERT INTO " + table + " (id, label) VALUES (?, ?)", 2, "rolled_back");
                status.setRollbackOnly();
            });

            Integer rolledBackCount = runtimeJdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE id = 2", Integer.class);
            assertThat(rolledBackCount).isZero();

            runtimeJdbcTemplate.update("DELETE FROM " + table + " WHERE id = 1");
            Integer remaining = runtimeJdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + table, Integer.class);
            assertThat(remaining).isZero();
        } finally {
            migratorJdbc.execute("DROP TABLE IF EXISTS " + table);
        }
    }
}
