package com.mindfulstep.backend.account;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("(dev | prod) & !test & !bootstrap")
@RequestMapping("/api/v1/auth/game-rounds")
class GameRoundController {
    private final GameRoundService rounds;

    GameRoundController(GameRoundService rounds) {
        this.rounds = rounds;
    }

    @PostMapping
    ResponseEntity<?> start(Principal principal, @Valid @RequestBody Start input) {
        return reply(rounds.start(owner(principal, input.accountEmail()), input));
    }

    @PostMapping("/{id}/answer")
    ResponseEntity<?> answer(Principal principal, @PathVariable UUID id, @Valid @RequestBody Answer input) {
        return reply(rounds.answer(owner(principal, input.accountEmail()), id, input));
    }

    @PostMapping("/{id}/finish")
    ResponseEntity<?> finish(Principal principal, @PathVariable UUID id, @Valid @RequestBody Finish input) {
        return reply(rounds.finish(owner(principal, input.accountEmail()), id, input));
    }

    @PostMapping("/{id}/card")
    ResponseEntity<?> card(Principal principal, @PathVariable UUID id, @Valid @RequestBody Card input) {
        return reply(rounds.card(owner(principal, input.accountEmail()), id, input));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> rejected(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure("GAME_ROUND_REJECTED", error.getReason(), null));
    }

    private static String owner(Principal principal, String expected) {
        if (!principal.getName().equals(expected)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The active account changed.");
        return principal.getName();
    }

    private static ResponseEntity<?> reply(Object data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Game round", data));
    }

    record Start(@NotBlank @Size(max = 254) String accountEmail, @NotBlank @Size(max = 40) String game,
                 UUID lease, @Size(max = 80) String zone, @Size(max = 30) String topic,
                 @Size(max = 20) String path, Boolean advanced) {}
    record Answer(@NotBlank @Size(max = 254) String accountEmail, @NotNull @Min(0) @Max(199) Integer index,
                  @NotNull @Min(0) @Max(3) Integer choice, @Min(0) @Max(4) Integer attack) {}
    record Finish(@NotBlank @Size(max = 254) String accountEmail,
                  @Size(max = 16) List<@NotNull @Min(1) @Max(4) Integer> moves) {}
    record Card(@NotBlank @Size(max = 254) String accountEmail, @NotNull @Min(0) @Max(255) Integer index,
                @NotNull @Min(0) @Max(7) Integer position) {}
}
