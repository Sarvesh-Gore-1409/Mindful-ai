package com.mindfulstep.backend.resources;

import static com.mindfulstep.backend.resources.ResourceModels.*;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/resources")
@Profile("(dev | prod) & !test & !bootstrap")
class EducationalResourceController {
    private final EducationalResources resources;
    private final AccountStore accounts;

    EducationalResourceController(EducationalResources resources, AccountStore accounts) {
        this.resources = resources;
        this.accounts = accounts;
    }

    @GetMapping("/videos")
    ResponseEntity<?> videos(Principal principal, @RequestParam(required = false) String careerId,
            @RequestParam(required = false) String conceptId, @RequestParam(required = false) String topicTitle,
            @RequestParam(required = false) String level,
            @RequestParam(defaultValue = "en") String language, @RequestParam(defaultValue = "20") int minutes,
            @RequestParam(defaultValue = "learn") Objective objective) {
        return ok(resources.videos(owner(principal), EducationalResources.criteria(careerId, conceptId, topicTitle, level, language, minutes, objective)));
    }

    @GetMapping("/courses")
    ResponseEntity<?> courses(Principal principal, @RequestParam(required = false) String careerId,
            @RequestParam(required = false) String conceptId, @RequestParam(required = false) String topicTitle,
            @RequestParam(required = false) String level,
            @RequestParam(defaultValue = "en") String language, @RequestParam(defaultValue = "20") int minutes,
            @RequestParam(defaultValue = "learn") Objective objective) {
        return ok(resources.courses(owner(principal), EducationalResources.criteria(careerId, conceptId, topicTitle, level, language, minutes, objective)));
    }

    @GetMapping("/saved")
    ResponseEntity<?> saved(Principal principal) {
        return ok(resources.saved(owner(principal)));
    }

    @PostMapping("/save")
    ResponseEntity<?> save(Principal principal, @Valid @RequestBody Selection input) {
        bind(principal, input.accountEmail());
        return ok(resources.save(owner(principal), input));
    }

    @DeleteMapping("/saved/{id}")
    ResponseEntity<?> remove(Principal principal, @PathVariable UUID id) {
        return ok(resources.remove(owner(principal), id));
    }

    @PatchMapping("/saved/{id}/completion")
    ResponseEntity<?> complete(Principal principal, @PathVariable UUID id, @Valid @RequestBody Completion input) {
        bind(principal, input.accountEmail());
        return ok(resources.complete(owner(principal), id, input.completed()));
    }

    @PostMapping("/attach")
    ResponseEntity<?> attach(Principal principal, @Valid @RequestBody Attachment input) {
        bind(principal, input.accountEmail());
        return ok(resources.attach(owner(principal), input));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<ApiResponse<Void>> error(ResponseStatusException exception) {
        var status = exception.getStatusCode();
        String code = switch (status.value()) {
            case 401 -> "SIGN_IN_REQUIRED";
            case 403 -> "WORKSPACE_SESSION_MISMATCH";
            case 404 -> "RESOURCE_UNAVAILABLE";
            case 409 -> "RESOURCE_CONFLICT";
            default -> "INVALID_RESOURCE_REQUEST";
        };
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure(code, exception.getReason(), null));
    }

    private static void bind(Principal principal, String expected) {
        if (!principal.getName().equals(expected)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The active account changed.");
        }
    }

    private AccountStore.Account owner(Principal principal) {
        return accounts.find(principal.getName()).orElseThrow(
            () -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to continue."));
    }

    private static <T> ResponseEntity<ApiResponse<T>> ok(T data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Educational resources", data));
    }
}
