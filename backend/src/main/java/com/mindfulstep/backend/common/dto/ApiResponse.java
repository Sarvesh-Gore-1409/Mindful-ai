package com.mindfulstep.backend.common.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.mindfulstep.backend.common.filter.RequestCorrelationFilter;
import org.slf4j.MDC;

import java.time.Instant;

public record ApiResponse<T>(
    boolean success,
    String message,
    T data,
    Instant timestamp,
    String requestId,
    @JsonInclude(JsonInclude.Include.NON_NULL) String errorCode
) {
    public static <T> ApiResponse<T> success(String message, T data) {
        return new ApiResponse<>(true, message, data, Instant.now(), MDC.get(RequestCorrelationFilter.MDC_KEY), null);
    }

    public static <T> ApiResponse<T> failure(String code, String message, T data) {
        return new ApiResponse<>(false, message, data, Instant.now(), MDC.get(RequestCorrelationFilter.MDC_KEY), code);
    }
}
