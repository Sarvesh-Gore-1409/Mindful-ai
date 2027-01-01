package com.mindfulstep.backend.resources;

import static com.mindfulstep.backend.resources.ResourceModels.*;

import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Repository
@Profile("(dev | prod) & !test & !bootstrap")
class SavedResourceStore {
    private final JdbcTemplate jdbc;

    SavedResourceStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    List<SavedRow> list(String email) {
        return jdbc.query("""
            SELECT s.id, s.resource_kind, s.resource_key, s.saved_at, s.completed_at
            FROM saved_educational_resource s JOIN user_account a ON a.id = s.user_id
            WHERE a.email = ? ORDER BY s.saved_at DESC, s.id LIMIT 100
            """, (row, index) -> {
                var completed = row.getTimestamp("completed_at");
                return new SavedRow(UUID.fromString(row.getString("id")), Kind.valueOf(row.getString("resource_kind")),
                    row.getString("resource_key"), row.getTimestamp("saved_at").toInstant(),
                    completed == null ? null : completed.toInstant());
            }, email);
    }

    @Transactional
    void save(String email, Kind kind, String key) {
        Long userId = jdbc.queryForObject("SELECT id FROM user_account WHERE email = ? FOR UPDATE", Long.class, email);
        Integer exists = jdbc.queryForObject("""
            SELECT COUNT(*) FROM saved_educational_resource WHERE user_id = ? AND resource_kind = ? AND resource_key = ?
            """, Integer.class, userId, kind.name(), key);
        if (exists != null && exists != 0) return;
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM saved_educational_resource WHERE user_id = ?",
            Integer.class, userId);
        if (count != null && count >= 100) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Remove a saved resource before adding another.");
        }
        jdbc.update("""
            INSERT INTO saved_educational_resource(user_id, id, resource_kind, resource_key) VALUES (?, ?, ?, ?)
            """, userId, UUID.randomUUID().toString(), kind.name(), key);
    }

    boolean delete(String email, UUID id) {
        return jdbc.update("""
            DELETE s FROM saved_educational_resource s JOIN user_account a ON a.id = s.user_id
            WHERE a.email = ? AND s.id = ?
            """, email, id.toString()) != 0;
    }

    boolean complete(String email, UUID id, boolean completed) {
        return jdbc.update("""
            UPDATE saved_educational_resource s JOIN user_account a ON a.id = s.user_id
            SET s.completed_at = CASE WHEN ? THEN COALESCE(s.completed_at, UTC_TIMESTAMP(6)) ELSE NULL END
            WHERE a.email = ? AND s.id = ?
            """, completed, email, id.toString()) != 0;
    }
}
