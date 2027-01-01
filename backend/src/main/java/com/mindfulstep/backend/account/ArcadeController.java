package com.mindfulstep.backend.account;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("(dev | prod) & !test & !bootstrap")
@RequestMapping("/api/v1/auth/arcade")
public class ArcadeController {
    private final ObjectProvider<AccountStore> accounts;
    private final JdbcTemplate jdbc;

    public ArcadeController(ObjectProvider<AccountStore> accounts, JdbcTemplate jdbc) {
        this.accounts = accounts;
        this.jdbc = jdbc;
    }

    @GetMapping
    @Transactional
    public ResponseEntity<?> status(Principal principal,
            @RequestParam(defaultValue = "UTC") @Size(max = 80) String zone) {
        return update(principal.getName(), zone, null, ArcadeAllowance.Action.STATUS);
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> control(Principal principal, @Valid @RequestBody Request request) {
        if (!principal.getName().equals(request.accountEmail())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiResponse.failure("WORKSPACE_SESSION_MISMATCH", "The active account changed. Reload before playing.", null));
        }
        return update(principal.getName(), request.zone(), request.session(), request.action());
    }

    private ResponseEntity<?> update(String email, String zone, String session, ArcadeAllowance.Action action) {
        var account = accounts.getObject().find(email).orElse(null);
        if (account == null || !account.experience().equals("genZ")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiResponse.failure("EXPERIENCE_REQUIRED", "The arcade is available in the Gen Z workspace.", null));
        }
        var timetable = account.workspace().path("timetable");
        ZoneId preferred = zone(timetable.path("settings").path("timeZone").asString(zone));
        Instant instant = Instant.now();
        jdbc.update("""
            INSERT INTO arcade_allowance(email, zone_id, play_day)
            VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE email = arcade_allowance.email
            """, email, preferred.getId(), LocalDate.ofInstant(instant, preferred));
        var existing = jdbc.queryForObject("""
            SELECT zone_id, play_day, used_ms, lease_holder, charged_at_ms, expires_at_ms, last_played_at_ms
            FROM arcade_allowance WHERE email = ? FOR UPDATE
            """, (row, index) -> new Saved(ZoneId.of(row.getString("zone_id")), new ArcadeAllowance(
                row.getObject("play_day", LocalDate.class), row.getInt("used_ms"), row.getString("lease_holder"),
                row.getLong("charged_at_ms"), row.getLong("expires_at_ms")), row.getLong("last_played_at_ms")), email);
        instant = Instant.now();
        var day = LocalDate.ofInstant(instant, existing.zone());
        long now = instant.toEpochMilli();
        long midnight = day.plusDays(1).atStartOfDay(existing.zone()).toInstant().toEpochMilli();
        boolean unlocked = ArcadeAllowance.unlocked(jdbc, email, timetable, day, existing.zone());
        var state = existing.state().advance(day, now, midnight, session, unlocked, action);
        long lastPlayed = existing.state().day().equals(day) ? existing.lastPlayed() : 0;
        if (existing.state().day().equals(day) && state.used() > existing.state().used()) {
            lastPlayed = Math.max(lastPlayed, Math.min(now, existing.state().expires()));
        }
        jdbc.update("""
            UPDATE arcade_allowance SET play_day = ?, used_ms = ?, lease_holder = ?, charged_at_ms = ?,
                expires_at_ms = ?, last_played_at_ms = ?
            WHERE email = ?
            """, state.day(), state.used(), state.holder(), state.charged(), state.expires(), lastPlayed, email);
        boolean active = session != null && session.equals(state.holder());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Arcade allowance", new View(day.toString(), existing.zone().getId(),
            unlocked, state.used(), ArcadeAllowance.LIMIT - state.used(), active, state.holder() != null && !active,
            active ? state.expires() - now : 0, midnight - now)));
    }

    private static ZoneId zone(String value) {
        try { return ZoneId.of(value); }
        catch (DateTimeException ex) { return ZoneId.of("UTC"); }
    }

    private record Saved(ZoneId zone, ArcadeAllowance state, long lastPlayed) {}

    public record Request(
        @NotBlank @Size(max = 254) String accountEmail,
        @NotNull @Size(max = 80) String zone,
        @NotNull @Pattern(regexp = "[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}") String session,
        @NotNull ArcadeAllowance.Action action
    ) {}

    public record View(String day, String zone, boolean unlocked, int usedMs, int remainingMs,
        boolean active, boolean occupied, long leaseMs, long resetMs) {}
}
