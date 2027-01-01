package com.mindfulstep.backend.extension;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Instant;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("(dev | prod) & !test & !bootstrap")
class ExtensionController {
    private static final String SECRET = "[A-Za-z0-9_-]{43}";
    private final ExtensionCredentials credentials;

    ExtensionController(ExtensionCredentials credentials) {
        this.credentials = credentials;
    }

    @PostMapping("/api/v1/auth/extension/pair")
    ResponseEntity<?> pair(@Valid @RequestBody Pair input, Principal principal) {
        requireOwner(principal, input.accountEmail());
        return success(credentials.pair(principal.getName(), input.challenge()));
    }

    @PostMapping("/api/v1/auth/extension/revoke")
    ResponseEntity<?> revokeAll(@Valid @RequestBody Owner input, Principal principal) {
        requireOwner(principal, input.accountEmail());
        credentials.revokeAll(principal.getName());
        return success(null);
    }

    @PostMapping("/api/v1/extension/exchange")
    ResponseEntity<?> exchange(@Valid @RequestBody Exchange input) {
        return success(credentials.exchange(input.code(), input.verifier()));
    }

    @GetMapping("/api/v1/extension/session")
    ResponseEntity<?> session(@RequestHeader(value = "Authorization", required = false) String authorization) {
        Instant expires = credentials.authorize(token(authorization)).orElseThrow(ExtensionCredentials::unauthorized);
        return success(new Session(ExtensionCredentials.SCOPE, expires));
    }

    @DeleteMapping("/api/v1/extension/session")
    ResponseEntity<?> disconnect(@RequestHeader(value = "Authorization", required = false) String authorization) {
        credentials.revoke(token(authorization));
        return success(null);
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> failure(ResponseStatusException error) {
        String code = switch (error.getStatusCode().value()) {
            case 401 -> "EXTENSION_UNAUTHORIZED";
            case 403 -> "WORKSPACE_SESSION_MISMATCH";
            case 429 -> "EXTENSION_PAIR_LIMIT";
            default -> "EXTENSION_LINK_FAILED";
        };
        return ResponseEntity.status(error.getStatusCode()).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure(code, error.getReason(), null));
    }

    private static String token(String authorization) {
        if (authorization == null || !authorization.matches("Bearer " + SECRET)) throw ExtensionCredentials.unauthorized();
        return authorization.substring(7);
    }

    private static void requireOwner(Principal principal, String expected) {
        if (!principal.getName().equals(expected)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The active account changed. Sign in again.");
        }
    }

    private static ResponseEntity<?> success(Object data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Extension connection", data));
    }

    record Pair(@NotBlank @Size(max = 254) String accountEmail, @NotBlank @Pattern(regexp = SECRET) String challenge) {}
    record Owner(@NotBlank @Size(max = 254) String accountEmail) {}
    record Exchange(@NotBlank @Pattern(regexp = SECRET) String code, @NotBlank @Pattern(regexp = SECRET) String verifier) {
        @Override public String toString() { return "ExtensionExchange[redacted]"; }
    }
    record Session(String scope, Instant expiresAt) {}
}
