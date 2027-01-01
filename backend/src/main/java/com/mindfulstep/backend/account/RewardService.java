package com.mindfulstep.backend.account;

import com.mindfulstep.backend.account.persistence.WorkspaceNormalizationService;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
public class RewardService {
    private static final long MINUTE = 60_000;
    private static final long MAX_TIMER_AGE = 86_400_000;
    private static final int[] PET_THRESHOLDS = {0, 1, 3, 6, 10, 16};
    private final JdbcTemplate jdbc;
    private final WorkspaceNormalizationService normalization;
    private final Clock clock;

    @Autowired
    RewardService(JdbcTemplate jdbc, WorkspaceNormalizationService normalization) {
        this(jdbc, normalization, Clock.systemUTC());
    }

    RewardService(JdbcTemplate jdbc, WorkspaceNormalizationService normalization, Clock clock) {
        this.jdbc = jdbc;
        this.normalization = normalization;
        this.clock = clock;
    }

    Snapshot snapshot(String email) {
        long owner = owner(email, false);
        var entries = jdbc.query("""
            SELECT event_type, xp_amount FROM xp_transaction WHERE user_id = ? AND xp_amount > 0
            """, (row, index) -> new Entry(row.getString(1), row.getInt(2)), owner);
        var badges = jdbc.query("SELECT title FROM user_achievement WHERE user_id = ? ORDER BY title",
            (row, index) -> row.getString(1), owner);
        int points = entries.stream().mapToInt(Entry::points).sum();
        var counts = entries.stream().collect(java.util.stream.Collectors.groupingBy(Entry::type,
            java.util.stream.Collectors.counting()));
        int actions = actions(owner);
        Integer stage = jdbc.queryForObject("SELECT cyber_pet_stage FROM user_profile WHERE user_id = ?",
            Integer.class, owner);
        return new Snapshot(points, counts, badges, new Pet(Math.max(stage == null ? 0 : stage, stage(actions)), actions));
    }

    @Transactional
    TimerResult timer(String email, UUID id, Kind kind, Action action, Integer minutes, String timezone) {
        long owner = owner(email, true);
        long now = clock.millis();
        String key = kind + ":" + id;
        boolean rewarded = Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS (SELECT 1 FROM xp_transaction WHERE user_id = ? AND event_key = ?)
            """, Boolean.class, owner, key));
        if (rewarded) return new TimerResult(true, 0);
        if (action == Action.start) return start(owner, kind, id, minutes, zone(timezone), now);
        var timer = timers(owner).stream().filter(value -> value.kind() == kind && value.id().equals(id))
            .findFirst().orElse(null);
        if (timer == null || now - timer.started() > MAX_TIMER_AGE) {
            if (action == Action.cancel) return new TimerResult(false, 0);
            throw conflict("This timer is no longer active. Start a new session.");
        }
        long remaining = timer.left(now);
        return switch (action) {
            case cancel -> {
                remove(owner, kind, id);
                yield new TimerResult(false, 0);
            }
            case pause -> {
                if (kind != Kind.focus) throw invalid("Only focus timers can pause.");
                if (remaining > 0) updateTimer(owner, kind, remaining, null);
                yield new TimerResult(false, remaining);
            }
            case resume -> {
                if (kind != Kind.focus) throw invalid("Only focus timers can resume.");
                if (remaining > 0 && timer.runningSince() == null) {
                    requireNoOtherRunning(owner, now, kind);
                    updateTimer(owner, kind, remaining, now);
                }
                yield new TimerResult(false, remaining);
            }
            case finish -> {
                if (remaining > 0) yield new TimerResult(false, remaining);
                finish(owner, timer, key, now);
                yield new TimerResult(true, 0);
            }
            case start -> throw new IllegalStateException("Start handled separately");
        };
    }

    private TimerResult start(long owner, Kind kind, UUID id, Integer minutes, ZoneId zone, long now) {
        if (minutes == null || minutes < 1 || minutes > (kind == Kind.focus ? 180 : 60)) {
            throw invalid("Choose a supported timer duration.");
        }
        var existing = timers(owner).stream().filter(timer -> timer.kind() == kind).findFirst().orElse(null);
        if (existing != null && existing.id().equals(id)) return new TimerResult(false, existing.left(now));
        requireNoOtherRunning(owner, now, null);
        long duration = minutes * MINUTE;
        jdbc.update("""
            INSERT INTO reward_timer(user_id, kind, timer_id, timezone, minutes, started_ms,
                remaining_ms, running_since_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?) AS next_timer
            ON DUPLICATE KEY UPDATE timer_id = next_timer.timer_id, timezone = next_timer.timezone,
                minutes = next_timer.minutes, started_ms = next_timer.started_ms,
                remaining_ms = next_timer.remaining_ms, running_since_ms = next_timer.running_since_ms
            """, owner, kind.name(), id.toString(), zone.getId(), minutes, now, duration, now);
        return new TimerResult(false, duration);
    }

    private void requireNoOtherRunning(long owner, long now, Kind ignored) {
        if (timers(owner).stream().anyMatch(timer -> timer.kind() != ignored
                && timer.runningSince() != null && timer.left(now) > 0)) {
            throw conflict("Pause or end the running timer before starting another one.");
        }
    }

    private List<Timer> timers(long owner) {
        return jdbc.query("""
            SELECT kind, timer_id, timezone, minutes, started_ms, remaining_ms, running_since_ms
            FROM reward_timer WHERE user_id = ? FOR UPDATE
            """, (row, index) -> new Timer(Kind.valueOf(row.getString(1)), UUID.fromString(row.getString(2)),
                ZoneId.of(row.getString(3)), row.getInt(4), row.getLong(5), row.getLong(6), row.getObject(7, Long.class)), owner);
    }

    private void updateTimer(long owner, Kind kind, long remaining, Long runningSince) {
        jdbc.update("UPDATE reward_timer SET remaining_ms = ?, running_since_ms = ? WHERE user_id = ? AND kind = ?",
            remaining, runningSince, owner, kind.name());
    }

    private void remove(long owner, Kind kind, UUID id) {
        jdbc.update("DELETE FROM reward_timer WHERE user_id = ? AND kind = ? AND timer_id = ?",
            owner, kind.name(), id.toString());
    }

    private void finish(long owner, Timer timer, String key, long now) {
        long completed = timer.runningSince() == null ? now : timer.runningSince() + timer.remaining();
        var day = LocalDate.ofInstant(Instant.ofEpochMilli(completed), timer.zone());
        if (timer.kind() == Kind.focus) {
            jdbc.update("""
                INSERT INTO focus_session(user_id, session_key, session_date, duration_minutes, started_at, ended_at, verified)
                VALUES (?, ?, ?, ?, ?, ?, 1)
                """, owner, key, day, timer.minutes(), utc(timer.started()), utc(completed));
        }
        award(owner, key, timer.kind().name(), timer.kind() == Kind.focus ? 25 : 15, day);
        remove(owner, timer.kind(), timer.id());
        reconcile(owner);
    }

    int awardGame(long owner, String slug, LocalDate day) {
        String key = "game:" + slug;
        Integer awarded = jdbc.queryForObject(
            "SELECT COUNT(*) FROM xp_transaction WHERE user_id = ? AND event_key = ?", Integer.class, owner, key);
        if (awarded != null && awarded > 0) return 0;
        award(owner, key, "game", 20, day);
        return 20;
    }

    @Transactional
    public void completedConcept(String email, String conceptId) {
        long owner = owner(email, true);
        award(owner, "milestone:" + conceptId, "milestone", 30, LocalDate.now(clock));
        reconcile(owner);
    }

    void reconcile(long owner) {
        normalization.reconcileAchievements(owner);
        jdbc.update("UPDATE user_profile SET cyber_pet_stage = GREATEST(cyber_pet_stage, ?) WHERE user_id = ?",
            stage(actions(owner)), owner);
    }

    private int actions(long owner) {
        Integer total = jdbc.queryForObject("""
            SELECT COUNT(*) FROM xp_transaction
            WHERE user_id = ? AND event_type IN ('focus', 'offline', 'milestone') AND xp_amount > 0
            """, Integer.class, owner);
        return total == null ? 0 : total;
    }

    private void award(long owner, String key, String type, int points, LocalDate day) {
        jdbc.update("""
            INSERT INTO xp_transaction(user_id, event_key, event_type, xp_amount, awarded_date)
            VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE event_key = xp_transaction.event_key
            """, owner, key, type, points, day);
    }

    private long owner(String email, boolean lock) {
        return jdbc.query("SELECT id FROM user_account WHERE email = ?" + (lock ? " FOR UPDATE" : ""),
            (row, index) -> row.getLong(1), email).stream().findFirst().orElseThrow(() ->
            new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to continue."));
    }

    static int stage(int actions) {
        int stage = 0;
        while (stage + 1 < PET_THRESHOLDS.length && actions >= PET_THRESHOLDS[stage + 1]) stage++;
        return stage;
    }

    private static ZoneId zone(String timezone) {
        try { return ZoneId.of(timezone); }
        catch (DateTimeException | NullPointerException invalid) { throw invalid("Choose a valid timezone."); }
    }

    private static LocalDateTime utc(long milliseconds) {
        return LocalDateTime.ofInstant(Instant.ofEpochMilli(milliseconds), ZoneOffset.UTC);
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    enum Kind { focus, offline }
    enum Action { start, pause, resume, cancel, finish }
    record Snapshot(int points, java.util.Map<String, Long> counts, List<String> achievements, Pet pet) {}
    record Pet(int stage, int actions) {}
    record TimerResult(boolean completed, long remainingMs) {}
    private record Entry(String type, int points) {}
    private record Timer(Kind kind, UUID id, ZoneId zone, int minutes, long started, long remaining, Long runningSince) {
        long left(long now) { return runningSince == null ? remaining : Math.max(0, remaining - Math.max(0, now - runningSince)); }
    }
}
