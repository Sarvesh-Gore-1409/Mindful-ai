package com.mindfulstep.backend.common.service;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class DatabaseHealthService {
    public enum DatabaseStatus { UP, DOWN, UNKNOWN }

    private final ObjectProvider<JdbcTemplate> templates;

    public DatabaseHealthService(ObjectProvider<JdbcTemplate> templates) {
        this.templates = templates;
    }

    public boolean isDatabaseAvailable() {
        return check() == DatabaseStatus.UP;
    }

    public DatabaseStatus check() {
        JdbcTemplate jdbc = templates.getIfAvailable();
        if (jdbc == null) {
            return DatabaseStatus.UNKNOWN;
        }
        try {
            Boolean available = jdbc.execute((ConnectionCallback<Boolean>) connection -> {
                try (var statement = connection.createStatement()) {
                    statement.setQueryTimeout(2);
                    try (var result = statement.executeQuery("SELECT 1")) {
                        return result.next() && result.getInt(1) == 1;
                    }
                }
            });
            return Boolean.TRUE.equals(available) ? DatabaseStatus.UP : DatabaseStatus.DOWN;
        } catch (DataAccessException ex) {
            return DatabaseStatus.DOWN;
        }
    }
}
