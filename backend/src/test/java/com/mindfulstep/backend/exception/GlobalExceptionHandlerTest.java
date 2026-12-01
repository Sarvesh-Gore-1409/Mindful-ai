package com.mindfulstep.backend.exception;

import com.mindfulstep.backend.common.dto.ApiResponse;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.CannotGetJdbcConnectionException;

import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void databaseUnavailableReturns503WithoutLeakingDetails() {
        CannotGetJdbcConnectionException ex = new CannotGetJdbcConnectionException(
            "Failed to obtain JDBC Connection; password=secret", new SQLException("Connection refused")
        );

        ResponseEntity<ApiResponse<Void>> response = handler.handleDatabaseUnavailable(ex);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().success()).isFalse();
        assertThat(response.getBody().message()).isEqualTo("Database service is currently unavailable");
    }

    @Test
    void queryTimeoutReturns503() {
        ResponseEntity<ApiResponse<Void>> response = handler.handleQueryTimeout(
            new QueryTimeoutException("SELECT * FROM users timed out")
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Database request timed out");
    }

    @Test
    void dataIntegrityViolationReturns409() {
        ResponseEntity<ApiResponse<Void>> response = handler.handleDataIntegrityViolation(
            new DataIntegrityViolationException("Duplicate entry 'test' for key 'uk_email'")
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Data integrity constraint violation");
    }

    @Test
    void genericDataAccessExceptionReturns500() {
        ResponseEntity<ApiResponse<Void>> response = handler.handleDataAccessException(
            new DataAccessResourceFailureException("Internal SQL error")
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("A persistence error occurred");
    }
}
