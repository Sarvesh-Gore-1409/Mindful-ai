package com.mindfulstep.backend.account;

import com.mindfulstep.backend.account.persistence.WorkspaceNormalizationService;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Repository
@Profile("(dev | prod) & !test & !bootstrap")
class JdbcAccountStore implements AccountStore {

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final ObjectProvider<WorkspaceNormalizationService> normalizers;

    JdbcAccountStore(
            JdbcTemplate jdbc,
            ObjectMapper json,
            ObjectProvider<WorkspaceNormalizationService> normalizers) {
        this.jdbc = jdbc;
        this.json = json;
        this.normalizers = normalizers;
    }

    @Override
    public boolean available() {
        try {
            jdbc.execute("SELECT id FROM user_account LIMIT 1");
            return true;
        } catch (DataAccessException ex) {
            return false;
        }
    }

    @Override
    public Optional<Account> find(String email) {
        return jdbc.query("""
                SELECT a.id, a.email, a.preferred_name, a.password_hash, a.experience, a.workspace,
                    a.auth_version, a.account_role, c.share_with_ai, a.workspace_privacy_version
                FROM user_account a LEFT JOIN user_consent c ON a.id = c.user_id
                WHERE a.email = ? AND a.is_active = 1
                """, accountRow(), email).stream().findFirst();
    }

    @Override
    public long authVersion(String email) {
        return jdbc.query("SELECT auth_version FROM user_account WHERE email = ? AND is_active = 1",
            (row, index) -> row.getLong("auth_version"), email).stream().findFirst().orElse(-1L);
    }

    @Override
    public Optional<Session> session(String email) {
        return jdbc.query("SELECT id, auth_version, account_role FROM user_account WHERE email = ? AND is_active = 1",
            (row, index) -> new Session(row.getLong(1), row.getLong(2), Role.valueOf(row.getString(3))), email)
            .stream().findFirst();
    }

    @Override
    public Optional<Account> findUniqueName(String name, String experience) {
        var candidates = jdbc.query("""
                SELECT a.id, a.email, a.preferred_name, a.password_hash, a.experience, a.workspace,
                    a.auth_version, a.account_role, c.share_with_ai, a.workspace_privacy_version
                FROM user_account a LEFT JOIN user_consent c ON a.id = c.user_id
                WHERE a.experience = ? AND a.preferred_name = ? AND a.is_active = 1
                LIMIT 2
                """, accountRow(), experience, name);
        return candidates.size() == 1 ? Optional.of(candidates.get(0)) : Optional.empty();
    }

    private RowMapper<Account> accountRow() {
        return (row, index) -> {
            String workspace = row.getString("workspace");
            return new Account(row.getString("email"), row.getString("preferred_name"),
                row.getString("password_hash"), row.getString("experience"),
                workspace == null ? json.createObjectNode() : json.readTree(workspace), row.getLong("auth_version"),
                Role.valueOf(row.getString("account_role")), row.getBoolean("share_with_ai"),
                row.getLong("workspace_privacy_version"), row.getLong("id"));
        };
    }

    @Override
    @Transactional
    public Account create(String email, String name, String hash, String experience) {
        jdbc.update("""
                INSERT INTO user_account(email, preferred_name, password_hash, experience, workspace_migration_version)
                VALUES (?, ?, ?, ?, 2)
                """, email, name, hash, experience);
        var normalizer = normalizers.getIfAvailable();
        if (normalizer != null) {
            var meta = findUserMeta(email);
            if (meta != null) {
                normalizer.ensureBaseProfileAndConsent(meta.id(), meta.experience(), meta.termsAcceptedAt());
            }
        }
        return find(email).orElseThrow();
    }

    @Override
    @Transactional
    public void savePrivateWorkspace(String email, String section, JsonNode value, Long privacyVersion) {
        long current = jdbc.query("""
            SELECT workspace_privacy_version FROM user_account WHERE email = ? AND is_active = 1 FOR UPDATE
            """, (row, index) -> row.getLong(1), email).stream().findFirst()
            .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.UNAUTHORIZED, "Sign in to continue."));
        if ((privacyVersion == null && current != 0) || (privacyVersion != null && privacyVersion != current)) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.CONFLICT, "Privacy data changed. Reload the dashboard before saving.");
        }
        save(email, section, value);
    }

    @Override
    @Transactional
    public void save(String email, String section, JsonNode value) {
        if (section.equals("games")) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN, "Save scores through a verified game round.");
        }
        if (section.equals("mochi")) {
            int updated = jdbc.update("""
                UPDATE user_account
                SET workspace = JSON_REMOVE(
                    JSON_SET(COALESCE(workspace, JSON_OBJECT()), '$.mochi', CAST(? AS JSON)),
                    '$.profile.genZJourney.chat', '$.companion'
                ),
                workspace_migration_version = 2,
                workspace_migrated_at = UTC_TIMESTAMP(6)
                WHERE email = ?
                  AND COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(workspace, '$.mochi.revision'))
                    AS UNSIGNED), 0) = ?
                """, value.toString(), email, value.path("revision").asInt() - 1);
            if (updated == 0) throw new OptimisticLockingFailureException("Mochi workspace changed");
        } else {
            jdbc.update("""
                UPDATE user_account
                SET workspace = JSON_SET(COALESCE(workspace, JSON_OBJECT()), ?, CAST(? AS JSON)),
                    workspace_migration_version = 2,
                    workspace_migrated_at = UTC_TIMESTAMP(6)
                WHERE email = ?
                """, "$." + section, value.toString(), email);
        }

        var normalizer = normalizers.getIfAvailable();
        if (normalizer != null) {
            var meta = findUserMeta(email);
            if (meta != null) {
                normalizer.syncSection(meta.id(), meta.experience(), meta.termsAcceptedAt(), section, value);
            }
        }
    }

    private UserMeta findUserMeta(String email) {
        return jdbc.query("""
            SELECT id, experience, terms_accepted_at
            FROM user_account
            WHERE email = ?
            """, (rs, rowNum) -> {
                Timestamp ts = rs.getTimestamp("terms_accepted_at");
                return new UserMeta(
                    rs.getLong("id"),
                    rs.getString("experience"),
                    ts != null ? ts.toInstant() : Instant.now()
                );
            }, email).stream().findFirst().orElse(null);
    }

    private record UserMeta(long id, String experience, Instant termsAcceptedAt) {}
}
