package com.mindfulstep.backend.account;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("(dev | prod) & !test & !bootstrap")
@RequestMapping("/api/v1/auth/rewards")
class RewardController {
    private final RewardService rewards;

    RewardController(RewardService rewards) {
        this.rewards = rewards;
    }

    @GetMapping
    ResponseEntity<?> status(Principal principal) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(ApiResponse.success("Reward balance", rewards.snapshot(principal.getName())));
    }

    @PostMapping("/timer")
    ResponseEntity<?> timer(Principal principal, @Valid @RequestBody TimerCommand input) {
        String owner = principal.getName();
        if (!owner.equals(input.accountEmail())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The active account changed. Reload the dashboard.");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Activity timer",
            rewards.timer(owner, input.id(), input.kind(), input.action(), input.minutes(), input.timezone())));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<ApiResponse<Void>> invalidRewardRequest(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure("REWARD_REQUEST_REJECTED", error.getReason(), null));
    }

    record TimerCommand(@NotBlank @Size(max = 254) String accountEmail, @NotNull UUID id,
                        @NotNull RewardService.Kind kind, @NotNull RewardService.Action action,
                        Integer minutes, @Size(max = 80) String timezone) {
        @Override public String toString() { return "TimerCommand[redacted]"; }
    }
}
