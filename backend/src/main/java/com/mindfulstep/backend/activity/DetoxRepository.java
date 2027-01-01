package com.mindfulstep.backend.activity;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("(dev | prod) & !test & !bootstrap")
class DetoxRepository {
    record Plan(LocalDate start, ZoneId zone, List<Integer> targets, boolean paused, Instant lastReminder) {}

    private final JdbcTemplate jdbc;

    DetoxRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Plan> plan(long owner, boolean lock) {
        return jdbc.query("""
                SELECT adaptive_start_date, adaptive_timezone, adaptive_targets, adaptive_paused, last_reminder_at
                FROM detox_plan WHERE user_id = ? AND adaptive_start_date IS NOT NULL
                """ + (lock ? " FOR UPDATE" : ""), (row, index) -> {
            var reminder = row.getObject(5, LocalDateTime.class);
            return new Plan(row.getObject(1, LocalDate.class), ZoneId.of(row.getString(2)),
                Arrays.stream(row.getString(3).split(",")).map(Integer::valueOf).toList(), row.getBoolean(4),
                reminder == null ? null : reminder.toInstant(ZoneOffset.UTC));
        }, owner).stream().findFirst();
    }

    void approve(long owner, LocalDate start, ZoneId zone, List<Integer> targets) {
        String values = targets.stream().map(String::valueOf).collect(Collectors.joining(","));
        jdbc.update("""
            INSERT INTO detox_plan(user_id, adaptive_start_date, adaptive_timezone, adaptive_targets)
            VALUES (?, ?, ?, ?) AS approved
            ON DUPLICATE KEY UPDATE adaptive_start_date = approved.adaptive_start_date,
                adaptive_timezone = approved.adaptive_timezone, adaptive_targets = approved.adaptive_targets,
                adaptive_paused = 0
            """, owner, start, zone.getId(), values);
    }

    void pause(long owner, boolean paused) {
        jdbc.update("UPDATE detox_plan SET adaptive_paused = ? WHERE user_id = ?", paused, owner);
    }

    void markReminder(long owner, Instant now) {
        jdbc.update("UPDATE detox_plan SET last_reminder_at = ? WHERE user_id = ?",
            LocalDateTime.ofInstant(now, ZoneOffset.UTC), owner);
    }

    int learningCompletions(long owner, LocalDate start, LocalDate end) {
        Integer total = jdbc.queryForObject("""
            SELECT COUNT(*) FROM timetable_activity
            WHERE user_id = ? AND kind = 'learning' AND completion_status = 'completed'
                AND entry_key LIKE 'log:%' AND activity_date >= ? AND activity_date < ?
            """, Integer.class, owner, start, end);
        return total == null ? 0 : total;
    }

    boolean inStudySession(long owner, Instant now, ZoneId defaultZone) {
        ZoneId zone = jdbc.query("""
            SELECT JSON_UNQUOTE(JSON_EXTRACT(workspace, '$.timetable.settings.timeZone'))
            FROM user_account WHERE id = ? AND JSON_LENGTH(workspace, '$.timetable.week') = 7
            """, (row, index) -> {
                var value = row.getString(1);
                try { return value == null ? defaultZone : ZoneId.of(value); }
                catch (java.time.DateTimeException invalid) { return defaultZone; }
            }, owner).stream().findFirst().orElse(null);
        if (zone == null) return false;
        var local = now.atZone(zone);
        String time = local.toLocalTime().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm"));
        return Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS (
                SELECT 1 FROM timetable_activity AS slot
                WHERE slot.user_id = ? AND slot.day_of_week = ? AND slot.entry_key LIKE 'slot:%'
                    AND slot.kind = 'learning' AND slot.start_time <= ? AND slot.end_time > ?
                    AND NOT EXISTS (
                        SELECT 1 FROM timetable_activity AS log
                        WHERE log.user_id = slot.user_id AND log.activity_date = ?
                            AND log.entry_key LIKE 'log:%' AND log.kind = 'learning'
                            AND log.start_time = slot.start_time AND log.end_time = slot.end_time
                            AND log.completion_status IN ('completed', 'skipped')
                    )
            )
            """, Boolean.class, owner, local.getDayOfWeek().getValue() - 1, time, time, local.toLocalDate()));
    }
}
