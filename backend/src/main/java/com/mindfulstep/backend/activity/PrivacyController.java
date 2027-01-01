package com.mindfulstep.backend.activity;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/privacy")
@Profile("(dev | prod) & !test & !bootstrap")
class PrivacyController {
    private final PrivacyService privacy;

    PrivacyController(PrivacyService privacy) { this.privacy = privacy; }

    @GetMapping
    ResponseEntity<?> read(Principal principal) { return ok(privacy.view(principal.getName())); }

    @PatchMapping
    ResponseEntity<?> update(@Valid @RequestBody Preference input, Principal principal) {
        return ok(privacy.update(owner(input.accountEmail(), principal), input));
    }

    @DeleteMapping("/browsing")
    ResponseEntity<?> clearBrowsing(@Valid @RequestBody Confirm input, Principal principal) {
        return ok(Map.of("deleted", privacy.clearBrowsing(owner(input.accountEmail(), principal))));
    }

    @DeleteMapping("/conversations")
    ResponseEntity<?> clearConversations(@Valid @RequestBody Confirm input, Principal principal) {
        return ok(Map.of("deleted", privacy.clearConversations(owner(input.accountEmail(), principal))));
    }

    @GetMapping("/export")
    ResponseEntity<?> export(Principal principal) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_JSON)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mindfulstep-personal-data.json\"")
            .body(privacy.export(principal.getName()));
    }

    @DeleteMapping("/account")
    ResponseEntity<?> delete(@Valid @RequestBody Delete input, Principal principal, HttpServletRequest request,
                             HttpServletResponse response) {
        privacy.deleteAccount(owner(input.accountEmail(), principal), input.password());
        new SecurityContextLogoutHandler().logout(request, response, SecurityContextHolder.getContext().getAuthentication());
        return ok(Map.of("deleted", true));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> refusal(ResponseStatusException failure) {
        return ResponseEntity.status(failure.getStatusCode()).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure(failure instanceof PrivacyService.InvalidPassword
                ? "INVALID_CURRENT_PASSWORD" : "PRIVACY_REQUEST_REJECTED", failure.getReason(), null));
    }

    private static ResponseEntity<?> ok(Object data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Privacy controls", data));
    }

    private static String owner(String supplied, Principal principal) {
        if (!principal.getName().equals(supplied)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The active account changed. Reload the dashboard.");
        }
        return principal.getName();
    }

    record Preference(@NotBlank @Size(max = 254) String accountEmail, @NotNull Boolean monitoring,
                      @NotNull Boolean paused, @NotNull @Size(max = 50) List<String> excludedDomains,
                      @NotNull Boolean shareWithAi, @NotNull @PositiveOrZero Long revision) {}
    record Confirm(@NotBlank @Size(max = 254) String accountEmail) {}
    record Delete(@NotBlank @Size(max = 254) String accountEmail, @NotBlank @Size(max = 72) String password) {
        @Override public String toString() { return "DeleteAccount[redacted]"; }
    }
}
