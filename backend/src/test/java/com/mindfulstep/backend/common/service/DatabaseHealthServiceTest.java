package com.mindfulstep.backend.common.service;

import com.mindfulstep.backend.common.service.DatabaseHealthService.DatabaseStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLTimeoutException;
import java.sql.Statement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class DatabaseHealthServiceTest {
    @Test
    void checksDatabaseWithBoundedQueryAndClosesJdbcResources() throws Exception {
        DataSource source = mock(DataSource.class);
        Connection connection = mock(Connection.class);
        Statement statement = mock(Statement.class);
        ResultSet result = mock(ResultSet.class);
        when(source.getConnection()).thenReturn(connection);
        when(connection.createStatement()).thenReturn(statement);
        when(statement.executeQuery("SELECT 1")).thenReturn(result);
        when(result.next()).thenReturn(true);
        when(result.getInt(1)).thenReturn(1);

        assertThat(service(source).check()).isEqualTo(DatabaseStatus.UP);
        verify(statement).setQueryTimeout(2);
        verify(result).close();
        verify(statement).close();
        verify(connection).close();
    }

    @Test
    void reportsTimeoutAndReleasesConnection() throws Exception {
        DataSource source = mock(DataSource.class);
        Connection connection = mock(Connection.class);
        Statement statement = mock(Statement.class);
        when(source.getConnection()).thenReturn(connection);
        when(connection.createStatement()).thenReturn(statement);
        when(statement.executeQuery("SELECT 1")).thenThrow(new SQLTimeoutException("private JDBC detail"));

        assertThat(service(source).check()).isEqualTo(DatabaseStatus.DOWN);
        verify(statement).close();
        verify(connection).close();
    }

    @Test
    void missingDatasourceIsUnknown() {
        var factory = new StaticListableBeanFactory();
        assertThat(new DatabaseHealthService(factory.getBeanProvider(JdbcTemplate.class)).check())
            .isEqualTo(DatabaseStatus.UNKNOWN);
    }

    private DatabaseHealthService service(DataSource source) {
        var factory = new StaticListableBeanFactory();
        factory.addBean("jdbcTemplate", new JdbcTemplate(source));
        return new DatabaseHealthService(factory.getBeanProvider(JdbcTemplate.class));
    }
}
