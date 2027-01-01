package com.mindfulstep.backend.activity;

import com.mindfulstep.backend.common.dto.ApiResponse;
import com.mindfulstep.backend.extension.ExtensionCredentials;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/detox")
@Profile("(dev | prod) & !test & !bootstrap")
class DetoxController {
    private static final Pattern BEARER = Pattern.compile("Bearer [A-Za-z0-9_-]{43}");
    private final DetoxService detox;
    private final ExtensionCredentials credentials;

    DetoxController(DetoxService detox, ExtensionCredentials credentials) {
        this.detox = detox;
        this.credentials = credentials;
    }

    @GetMapping
    ResponseEntity<?> status(@RequestParam(defaultValue = "UTC") String timezone, Principal principal) {
        return response(detox.status(principal.getName(), timezone));
    }

    @PostMapping("/approve")
    ResponseEntity<?> approve(@Valid @RequestBody Approval input, Principal principal) {
        return response(detox.approve(owner(principal, input.accountEmail()), input.timezone(), input.targets()));
    }

    @PatchMapping("/plan")
    ResponseEntity<?> pause(@Valid @RequestBody Pause input, Principal principal) {
        return response(detox.pause(owner(principal, input.accountEmail()), input.paused()));
    }

    @PostMapping("/suggestion")
    ResponseEntity<?> suggestion(@Valid @RequestBody Suggestion input, Principal principal) {
        return response(detox.suggestion(owner(principal, input.accountEmail()), input.timezone(),
            Boolean.TRUE.equals(input.shareWithAi())));
    }

    @PostMapping("/extension/check")
    ResponseEntity<?> check(@RequestHeader(value = "Authorization", required = false) String bearer,
                           @Valid @RequestBody Check input) {
        if (bearer == null || !BEARER.matcher(bearer).matches()) throw ExtensionCredentials.unauthorized();
        long owner = credentials.ownerId(bearer.substring(7)).orElseThrow(ExtensionCredentials::unauthorized);
        return response(detox.reminder(owner, input.domain(), input.category(), Instant.now()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> failure(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure("DETOX_REQUEST_FAILED", error.getReason(), null));
    }

    private static ResponseEntity<?> response(Object value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Digital detox", value));
    }

    private static String owner(Principal principal, String expected) {
        String email = principal.getName();
        if (!email.equals(expected)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The active account changed. Reload the dashboard.");
        }
        return email;
    }

    record Approval(@NotBlank @Size(max = 254) String accountEmail, @NotBlank @Size(max = 80) String timezone,
                    @NotNull @Size(min = 3, max = 3) List<Integer> targets) {}
    record Pause(@NotBlank @Size(max = 254) String accountEmail, @NotNull Boolean paused) {}
    record Suggestion(@NotBlank @Size(max = 254) String accountEmail, @NotBlank @Size(max = 80) String timezone,
                      Boolean shareWithAi) {}
    record Check(@NotBlank @Size(max = 120) String domain, @NotBlank @Size(max = 20) String category) {
        @Override public String toString() { return "DetoxCheck[redacted]"; }
    }
}
