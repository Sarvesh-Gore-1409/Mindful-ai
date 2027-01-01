package com.mindfulstep.backend.account;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

record ArcadeAllowance(LocalDate day, int used, String holder, long charged, long expires) {
    static final int LIMIT = 15 * 60 * 1000;
    static final int LEASE = 9_000;

    enum Action { STATUS, START, PULSE, STOP }

    ArcadeAllowance advance(LocalDate today, long now, long midnight, String caller, boolean unlocked, Action action) {
        ArcadeAllowance previous = day.equals(today) ? this : new ArcadeAllowance(today, 0, null, 0, 0);
        long end = Math.min(now, previous.expires);
        int total = previous.used + (previous.holder == null ? 0
            : (int) Math.min(LIMIT - previous.used, Math.max(0, end - previous.charged)));
        String owner = total < LIMIT && now < previous.expires && unlocked ? previous.holder : null;
        boolean own = caller != null && caller.equals(owner);
        if (action == Action.STOP && own) owner = null;
        long deadline = owner == null ? 0 : previous.expires;
        if (unlocked && total < LIMIT
            && ((action == Action.START && (owner == null || own)) || (action == Action.PULSE && own))) {
            owner = caller;
            deadline = Math.min(midnight, Math.min(now + LEASE, now + LIMIT - total));
        }
        return new ArcadeAllowance(today, total, owner, owner == null ? 0 : Math.max(now, previous.charged), deadline);
    }

    static boolean unlocked(JdbcTemplate jdbc, String email, JsonNode timetable, LocalDate day, ZoneId zone) {
        int required = completedStudyMinutes(timetable, day);
        if (required == 0) return false;
        var from = LocalDateTime.ofInstant(day.atStartOfDay(zone).toInstant(), ZoneOffset.UTC);
        var until = LocalDateTime.ofInstant(day.plusDays(1).atStartOfDay(zone).toInstant(), ZoneOffset.UTC);
        Long minutes = jdbc.queryForObject("""
            SELECT COALESCE(SUM(f.duration_minutes), 0)
            FROM focus_session f JOIN user_account a ON a.id = f.user_id
            WHERE a.email = ? AND f.verified = 1 AND f.status = 'completed'
                AND f.started_at >= ? AND f.ended_at < ? AND f.ended_at > f.started_at
            """, Long.class, email, from, until);
        return minutes != null && minutes >= required;
    }

    static int completedStudyMinutes(JsonNode timetable, LocalDate day) {
        JsonNode rows = timetable.path("week").path(day.getDayOfWeek().getValue() - 1);
        JsonNode marks = timetable.path("activityLog");
        int minutes = 0;
        for (JsonNode row : rows) {
            if (!row.path("kind").asString("").equals("learning")) continue;
            if (!row.path("category").asString("").equals("golden")
                && !row.path("label").asString("").equals("Golden Study Block")) continue;
            String key = day + "|" + row.path("start").asString("") + "|" + row.path("end").asString("") + "|learning";
            if (!"completed".equals(marks.path(key).asString(""))) continue;
            try {
                int duration = LocalTime.parse(row.path("end").asString()).toSecondOfDay()
                    - LocalTime.parse(row.path("start").asString()).toSecondOfDay();
                minutes = Math.max(minutes, Math.floorMod(duration, 86_400) / 60);
            } catch (java.time.DateTimeException invalid) {
                // Historical timetable entries may contain incomplete times.
            }
        }
        return minutes;
    }
}
