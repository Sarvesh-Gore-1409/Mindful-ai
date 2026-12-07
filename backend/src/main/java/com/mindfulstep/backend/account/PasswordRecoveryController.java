package com.mindfulstep.backend.account;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
class PasswordRecoveryController {
    private final ObjectProvider<PasswordRecoveryService> services;

    PasswordRecoveryController(ObjectProvider<PasswordRecoveryService> services) {
        this.services = services;
    }

    @PostMapping("/forgot-password")
    ResponseEntity<ApiResponse<Void>> forgot(@Valid @RequestBody Forgot input, HttpServletRequest request) {
        var service = services.getIfAvailable();
        if (service == null || !service.canSend()) return unavailable();
        service.request(AccountController.normalize(input.email()), request.getRemoteAddr());
        return response(HttpStatus.ACCEPTED, ApiResponse.success(
            "If an account matches that email, a password reset link will be sent.", null));
    }

    @PostMapping("/reset-password")
    ResponseEntity<ApiResponse<Void>> reset(@Valid @RequestBody Reset input, HttpServletRequest request) {
        var service = services.getIfAvailable();
        if (service == null) return unavailable();
        if (AccountController.passwordBytes(input.password()) > 72) {
            return response(HttpStatus.BAD_REQUEST, ApiResponse.failure("INVALID_PASSWORD",
                "Use a password of at most 72 UTF-8 bytes.", null));
        }
        return switch (service.reset(input.token(), input.password(), request.getRemoteAddr())) {
            case CHANGED -> response(HttpStatus.OK, ApiResponse.success("Password updated. Sign in again.", null));
            case INVALID_LINK -> response(HttpStatus.BAD_REQUEST, ApiResponse.failure("RESET_LINK_INVALID",
                "This reset link is invalid, expired, or already used. Request a new link.", null));
            case LIMITED -> response(HttpStatus.TOO_MANY_REQUESTS, ApiResponse.failure("RESET_RATE_LIMITED",
                "Too many reset attempts. Try again in a few minutes.", null));
        };
    }

    private static ResponseEntity<ApiResponse<Void>> unavailable() {
        return response(HttpStatus.SERVICE_UNAVAILABLE, ApiResponse.failure("RECOVERY_UNAVAILABLE",
            "Password recovery is temporarily unavailable.", null));
    }

    private static ResponseEntity<ApiResponse<Void>> response(HttpStatus status, ApiResponse<Void> body) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(body);
    }

    record Forgot(@NotBlank @Email @Size(max = 254) String email) {
        @Override public String toString() { return "Forgot[redacted]"; }
    }

    record Reset(@NotBlank @Size(max = 128) String token, @NotBlank @Size(min = 12, max = 72) String password) {
        @Override public String toString() { return "Reset[redacted]"; }
    }
}
