package com.mindfulstep.backend.career;

import static com.mindfulstep.backend.career.CareerModels.*;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("(dev | prod) & !test & !bootstrap")
class CareerGuidanceController {
    private final CareerGuidance guidance;
    private final AccountStore accounts;

    CareerGuidanceController(CareerGuidance guidance, AccountStore accounts) {
        this.guidance = guidance;
        this.accounts = accounts;
    }

    @GetMapping("/api/v1/roadmap")
    ResponseEntity<ApiResponse<Guidance>> read(Principal principal) {
        return response(guidance.read(principal.getName()));
    }

    @PostMapping("/api/v1/career/recommendations")
    ResponseEntity<ApiResponse<Guidance>> recommend(@Valid @RequestBody Recommend input, Principal principal) {
        var account = owner(principal, input.accountEmail());
        var request = account.shareWithAi() ? input : new Recommend(input.questionnaire(), false, input.accountEmail());
        return response(guidance.recommend(account.email(), account.experience(), request));
    }

    @PostMapping("/api/v1/career/select")
    ResponseEntity<ApiResponse<Guidance>> select(@Valid @RequestBody Select input, Principal principal) {
        return response(guidance.select(owner(principal, input.accountEmail()).email(), input));
    }

    @PostMapping("/api/v1/roadmap/generate")
    ResponseEntity<ApiResponse<Guidance>> generate(@Valid @RequestBody Generate input, Principal principal) {
        var account = owner(principal, input.accountEmail());
        var request = account.shareWithAi() ? input : new Generate(input.careerId(), false, input.accountEmail());
        return response(guidance.generate(account.email(), account.experience(), request));
    }

    @PatchMapping("/api/v1/roadmap/concepts/{id}/progress")
    ResponseEntity<ApiResponse<Guidance>> progress(@PathVariable String id, @Valid @RequestBody ProgressChange input,
            Principal principal) {
        return response(guidance.progress(owner(principal, input.accountEmail()).email(), id, input.status()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<ApiResponse<Void>> error(ResponseStatusException exception) {
        var status = exception.getStatusCode();
        String code = switch (status.value()) {
            case 401 -> "SIGN_IN_REQUIRED";
            case 403 -> "WORKSPACE_SESSION_MISMATCH";
            case 404 -> "CAREER_NOT_FOUND";
            case 409 -> "CAREER_STATE_CHANGED";
            default -> "INVALID_CAREER_INPUT";
        };
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure(code, exception.getReason(), null));
    }

    private AccountStore.Account owner(Principal principal, String expected) {
        if (!principal.getName().equals(expected)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The active account changed.");
        }
        return accounts.find(principal.getName())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to continue."));
    }

    private ResponseEntity<ApiResponse<Guidance>> response(Guidance data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(ApiResponse.success("Career guidance", data));
    }
}
