package com.mindfulstep.backend.account.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Safe, repeatable startup backfill that migrates any legacy user_account.workspace JSON
 * rows into normalized tables while preserving the original JSON column intact.
 */
@Component
@Profile("(dev | prod) & !test & !bootstrap")
public class WorkspaceBackfillRunner {

    private static final Logger log = LoggerFactory.getLogger(WorkspaceBackfillRunner.class);
    static final int CURRENT_MIGRATION_VERSION = 2;

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final WorkspaceNormalizationService normalizer;

    public WorkspaceBackfillRunner(
            JdbcTemplate jdbc,
            ObjectMapper json,
            WorkspaceNormalizationService normalizer) {
        this.jdbc = jdbc;
        this.json = json;
        this.normalizer = normalizer;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public int migratePendingAccounts() {
        List<AccountRow> pending = jdbc.query("""
            SELECT id, experience, terms_accepted_at, workspace
            FROM user_account
            WHERE workspace_migration_version < ?
            """, (rs, rowNum) -> {
                Timestamp terms = rs.getTimestamp("terms_accepted_at");
                String raw = rs.getString("workspace");
                JsonNode workspace = raw == null ? json.createObjectNode() : json.readTree(raw);
                return new AccountRow(
                    rs.getLong("id"),
                    rs.getString("experience"),
                    terms != null ? terms.toInstant() : Instant.now(),
                    workspace
                );
            }, CURRENT_MIGRATION_VERSION);

        for (AccountRow row : pending) {
            normalizer.migrateFullWorkspace(row.id(), row.experience(), row.termsAcceptedAt(), row.workspace());
            jdbc.update("""
                UPDATE user_account
                SET workspace_migration_version = ?,
                    workspace_migrated_at = UTC_TIMESTAMP(6)
                WHERE id = ?
                """, CURRENT_MIGRATION_VERSION, row.id());
        }

        if (!pending.isEmpty()) {
            log.info("Migrated {} account workspace records into normalized tables (version {})",
                pending.size(), CURRENT_MIGRATION_VERSION);
        }
        return pending.size();
    }

    private record AccountRow(long id, String experience, Instant termsAcceptedAt, JsonNode workspace) {}
}
