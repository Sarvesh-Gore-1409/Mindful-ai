package com.mindfulstep.backend.ai;

import org.springframework.http.HttpStatus;

public class AiServiceException extends RuntimeException {
    enum Failure {
        DISABLED("AI_SERVICE_DISABLED", HttpStatus.SERVICE_UNAVAILABLE, "AI service integration is disabled."),
        NOT_CONFIGURED("AI_SERVICE_NOT_CONFIGURED", HttpStatus.SERVICE_UNAVAILABLE, "AI service integration needs configuration."),
        UNAVAILABLE("AI_SERVICE_UNAVAILABLE", HttpStatus.SERVICE_UNAVAILABLE, "AI service is unavailable."),
        TIMEOUT("AI_SERVICE_TIMEOUT", HttpStatus.GATEWAY_TIMEOUT, "AI service did not respond in time."),
        INVALID_RESPONSE("AI_SERVICE_INVALID_RESPONSE", HttpStatus.BAD_GATEWAY, "AI service returned an invalid response."),
        QUOTA("AI_CHAT_QUOTA", HttpStatus.TOO_MANY_REQUESTS, "Live Mochi is temporarily at capacity."),
        RATE_LIMITED("AI_CHAT_RATE_LIMITED", HttpStatus.TOO_MANY_REQUESTS, "Wait before asking Mochi again."),
        AUTH_REJECTED("AI_SERVICE_AUTH_REJECTED", HttpStatus.BAD_GATEWAY, "AI service rejected the backend credentials.");

        final String code;
        final HttpStatus status;
        final String message;

        Failure(String code, HttpStatus status, String message) {
            this.code = code;
            this.status = status;
            this.message = message;
        }
    }

    final Failure failure;

    AiServiceException(Failure failure) {
        super(failure.message);
        this.failure = failure;
    }
}
