package com.mindfulstep.backend.activity;

import static com.mindfulstep.backend.activity.BrowserActivityDto.*;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("(dev | prod) & !test & !bootstrap")
class BrowserActivityJdbcRepository {
    private final JdbcTemplate jdbc;

    BrowserActivityJdbcRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    record Consent(boolean granted, boolean paused, Instant since, Instant deletedThrough, String exclusions,
                   boolean shareWithAi, long revision) {
        Consent(boolean granted, boolean paused, Instant since, Instant deletedThrough, String exclusions) {
            this(granted, paused, since, deletedThrough, exclusions, false, 0);
        }
        List<String> domains() {
            return exclusions == null || exclusions.isBlank() ? List.of()
                : java.util.Arrays.stream(exclusions.split("[\\r\\n,]+")).map(String::strip)
                    .filter(value -> !value.isEmpty()).toList();
        }
    }

    Optional<Long> account(String email, boolean lock) {
        return jdbc.query("SELECT id FROM user_account WHERE email = ? AND is_active = 1" + (lock ? " FOR UPDATE" : ""),
            (row, index) -> row.getLong(1), email).stream().findFirst();
    }

    Optional<Consent> consent(long id) {
        return consent(id, true);
    }

    Optional<Consent> consent(long id, boolean lock) {
        return jdbc.query("""
            SELECT c.consent_granted, c.tracking_paused, c.activity_allowed_since, c.activity_deleted_through,
                c.excluded_domains_text, c.share_with_ai, c.privacy_revision
            FROM user_account a JOIN user_consent c ON c.user_id = a.id
            WHERE a.id = ? AND a.is_active = 1
            """ + (lock ? " FOR UPDATE" : ""), (row, index) -> new Consent(row.getBoolean(1), row.getBoolean(2),
                instant(row.getObject(3, LocalDateTime.class)), instant(row.getObject(4, LocalDateTime.class)),
                row.getString(5), row.getBoolean(6), row.getLong(7)), id).stream().findFirst();
    }

    boolean exists(long owner, UUID id) {
        return !jdbc.queryForList("SELECT id FROM browser_activity WHERE user_id = ? AND entry_uuid = ? FOR SHARE",
            Long.class, owner, id.toString()).isEmpty();
    }

    void save(long owner, List<Event> events) {
        jdbc.batchUpdate("""
            INSERT INTO browser_activity
              (user_id, entry_uuid, domain_or_app, category, activity_date, duration_minutes, source,
               started_at, ended_at, active_milliseconds)
            VALUES (?, ?, ?, ?, ?, ?, 'extension', ?, ?, ?)
            """, events.stream().map(event -> new Object[]{owner, event.id().toString(), event.domain(), event.category(),
                utc(event.start()).toLocalDate(), event.milliseconds() / 60000, utc(event.start()), utc(event.end()),
                event.milliseconds()}).toList());
    }

    void preferences(long owner, boolean granted, boolean paused, List<String> exclusions, boolean shareWithAi) {
        Instant now = Instant.now();
        String text = String.join("\n", exclusions);
        jdbc.update("""
            UPDATE user_consent
            SET activity_allowed_since = CASE WHEN ? = 0 OR ? = 1 THEN NULL
                    WHEN consent_granted = 0 OR tracking_paused = 1 OR activity_allowed_since IS NULL
                    THEN ? ELSE activity_allowed_since END,
                consent_granted = ?, tracking_paused = ?, excluded_domains_text = ?,
                share_with_ai = ?, privacy_revision = privacy_revision + 1
            WHERE user_id = ?
            """, granted, paused, utc(now), granted, paused, text, shareWithAi, owner);
    }

    void categories(long owner, List<CategoryChange> changes) {
        for (CategoryChange change : changes) category(owner, change.domain(), change.category());
    }

    void replaceCategories(long owner, List<CategoryChange> changes) {
        jdbc.update("DELETE FROM website_category WHERE user_id = ?", owner);
        for (CategoryChange change : changes) category(owner, change.domain(), change.category());
    }

    List<Event> read(long owner, Instant from, Instant until) {
        return jdbc.query("""
            SELECT entry_uuid, domain_or_app, category, started_at, ended_at, active_milliseconds
            FROM browser_activity
            WHERE user_id = ? AND source = 'extension' AND started_at >= ? AND started_at < ? AND ended_at > ?
            ORDER BY started_at, entry_uuid
            """, (row, index) -> new Event(UUID.fromString(row.getString(1)), row.getString(2), row.getString(3),
                instant(row.getObject(4, LocalDateTime.class)), instant(row.getObject(5, LocalDateTime.class)), row.getInt(6)),
            owner, utc(from.minusSeconds(45)), utc(until), utc(from));
    }

    Map<String, String> categories(long owner) {
        var categories = new HashMap<String, String>();
        jdbc.query("SELECT domain, category FROM website_category WHERE user_id = ?", row -> {
            categories.put(row.getString(1), row.getString(2));
        }, owner);
        return categories;
    }

    void category(long owner, String domain, String category) {
        if (category == null) {
            jdbc.update("DELETE FROM website_category WHERE user_id = ? AND domain = ?", owner, domain);
        } else {
            jdbc.update("""
                INSERT INTO website_category(user_id, domain, category) VALUES (?, ?, ?) AS chosen
                ON DUPLICATE KEY UPDATE category = chosen.category
                """, owner, domain, category);
        }
    }

    int deleteHistory(long owner, Instant cutoff) {
        jdbc.update("UPDATE user_consent SET activity_deleted_through = ? WHERE user_id = ?", utc(cutoff), owner);
        return jdbc.update("DELETE FROM browser_activity WHERE user_id = ? AND source = 'extension'", owner);
    }

    int expire(Instant before) {
        return jdbc.update("DELETE FROM browser_activity WHERE source = 'extension' AND ended_at < ? LIMIT 5000", utc(before));
    }

    private static Instant instant(LocalDateTime date) { return date == null ? null : date.toInstant(ZoneOffset.UTC); }
    private static LocalDateTime utc(Instant time) { return LocalDateTime.ofInstant(time, ZoneOffset.UTC); }
}
