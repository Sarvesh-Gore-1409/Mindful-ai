package com.mindfulstep.backend.activity;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Repository
@Profile("(dev | prod) & !test & !bootstrap")
class ProgressAnalyticsRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    ProgressAnalyticsRepository(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    Optional<Account> account(String email) {
        return jdbc.query("""
            SELECT a.id, a.workspace, c.guidance_state
            FROM user_account a LEFT JOIN career_guidance c ON a.id = c.user_id
            WHERE a.email = ?
            """, (rs, row) -> new Account(rs.getLong(1), parse(rs.getString(2)), parse(rs.getString(3))), email)
            .stream().findFirst();
    }

    List<Manual> manual(long owner, LocalDate from, LocalDate until) {
        return jdbc.query("""
            SELECT summary_date, phone_minutes FROM daily_usage_summary
            WHERE user_id = ? AND summary_date >= ? AND summary_date < ? AND source = 'manual_daily'
            """, (rs, row) -> new Manual(rs.getObject(1, LocalDate.class), rs.getInt(2)), owner, from, until);
    }

    List<Focus> focus(long owner, LocalDate from, LocalDate until) {
        return jdbc.query("""
            SELECT session_date, COALESCE(SUM(CASE WHEN verified = 1 THEN duration_minutes END), 0),
                   COUNT(CASE WHEN verified = 1 THEN 1 END),
                   COALESCE(SUM(CASE WHEN verified = 0 THEN duration_minutes END), 0)
            FROM focus_session
            WHERE user_id = ? AND session_date >= ? AND session_date < ?
                AND status = 'completed' AND duration_minutes BETWEEN 1 AND 180
            GROUP BY session_date
            """, (rs, row) -> new Focus(rs.getObject(1, LocalDate.class), rs.getInt(2), rs.getInt(3), rs.getLong(4)),
            owner, from, until);
    }

    List<Task> tasks(long owner, LocalDate from, LocalDate until) {
        return jdbc.query("""
            SELECT CASE WHEN entry_key LIKE 'slot:%' THEN NULL ELSE activity_date END,
                start_time, end_time, kind, completion_status, day_of_week
            FROM timetable_activity
            WHERE user_id = ? AND (
                (entry_key LIKE 'log:%' AND activity_date >= ? AND activity_date < ?)
                OR entry_key LIKE 'slot:%')
            """, (rs, row) -> new Task(rs.getObject(1, LocalDate.class), time(rs.getString(2)),
                time(rs.getString(3)), rs.getString(4), rs.getString(5), rs.getInt(6)),
            owner, from, until).stream().filter(task -> task.start() != null && task.end() != null).toList();
    }

    List<GameDay> games(long owner, LocalDate from, LocalDate until) {
        return jdbc.query("""
            SELECT played_day, game_name, COUNT(*), MAX(score), SUM(correct_count), SUM(answered_count)
            FROM educational_game_round WHERE user_id = ? AND played_day >= ? AND played_day < ?
            GROUP BY played_day, game_name ORDER BY played_day, game_name
            """, (rs, row) -> new GameDay(rs.getObject(1, LocalDate.class), rs.getString(2),
                rs.getInt(3), rs.getInt(4), rs.getLong(5), rs.getLong(6)), owner, from, until);
    }

    List<String> achievements(long owner, LocalDate from, LocalDate until, java.time.ZoneId zone) {
        return jdbc.queryForList("""
            SELECT title FROM user_achievement WHERE user_id = ? AND unlocked_at >= ? AND unlocked_at < ?
            ORDER BY unlocked_at DESC, achievement_code LIMIT 12
            """, String.class, owner, from.atStartOfDay(zone).toInstant().atOffset(java.time.ZoneOffset.UTC).toLocalDateTime(),
            until.atStartOfDay(zone).toInstant().atOffset(java.time.ZoneOffset.UTC).toLocalDateTime());
    }

    private JsonNode parse(String raw) {
        return raw == null ? json.createObjectNode() : json.readTree(raw);
    }

    private static LocalTime time(String value) {
        try { return value == null ? null : LocalTime.parse(value); }
        catch (java.time.format.DateTimeParseException invalid) { return null; }
    }

    record Account(long owner, JsonNode workspace, JsonNode guidance) {}
    record Manual(LocalDate day, int phoneMinutes) {}
    record Focus(LocalDate day, int minutes, int sessions, long reportedMinutes) {}
    record Task(LocalDate day, LocalTime start, LocalTime end, String kind, String status, int weekday) {}
    record GameDay(LocalDate day, String name, int rounds, int best, long correct, long answered) {}
}
