package com.mindfulstep.backend.integration;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Tag("integration")
@SpringBootTest
@ActiveProfiles("integration")
class DatabasePermissionIntegrationTest {

    @Autowired
    private JdbcTemplate runtimeJdbcTemplate;

    @Value("${spring.datasource.url}")
    private String testUrl;

    @Value("${spring.flyway.user}")
    private String migratorUser;

    @Value("${spring.flyway.password}")
    private String migratorPassword;

    @Test
    void runtimeUserCannotModifySchemaAndDiffersFromMigrator() {
        String runtimeIdentity = runtimeJdbcTemplate.queryForObject("SELECT CURRENT_USER()", String.class);
        JdbcTemplate migratorJdbc = new JdbcTemplate(
            new DriverManagerDataSource(testUrl, migratorUser, migratorPassword)
        );
        String migratorIdentity = migratorJdbc.queryForObject("SELECT CURRENT_USER()", String.class);

        assertThat(runtimeIdentity).isNotEqualTo(migratorIdentity);
        assertThat(runtimeIdentity).startsWith("mindfulstep_test_user@");
        assertThat(migratorIdentity).startsWith("mindfulstep_test_migrator@");

        assertThatThrownBy(() ->
            runtimeJdbcTemplate.execute("CREATE TABLE step5_forbidden_tmp (id INT PRIMARY KEY)")
        ).isInstanceOf(DataAccessException.class);
    }
}
