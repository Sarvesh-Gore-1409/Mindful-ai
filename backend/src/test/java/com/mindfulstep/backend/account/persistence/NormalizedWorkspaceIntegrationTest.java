package com.mindfulstep.backend.account.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.mindfulstep.backend.account.AccountStore;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

@Tag("integration")
@SpringBootTest(properties = "debug=false")
@ActiveProfiles({"dev", "integration"})
class NormalizedWorkspaceIntegrationTest {

    private static final List<String> NORMALIZED_TABLES = List.of(
        "user_profile", "career_goal", "learning_milestone", "timetable_activity",
        "chat_conversation", "chat_message", "browser_activity", "daily_usage_summary",
        "focus_session", "game_result", "xp_transaction", "user_achievement",
        "user_consent", "detox_plan"
    );

    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired AccountStore accounts;
    @Autowired WorkspaceBackfillRunner backfill;
    @Autowired UserProfileRepository profiles;
    @Autowired XpTransactionRepository xpTransactions;
    @Autowired GameResultRepository gameResults;
    @Autowired CareerGoalRepository careerGoals;
    @Autowired UserAchievementRepository achievements;

    private final String emailA = "norm-a-" + UUID.randomUUID() + "@example.test";
    private final String emailB = "norm-b-" + UUID.randomUUID() + "@example.test";

    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM user_account WHERE email IN (?, ?)", emailA, emailB);
    }

    @Test
    void normalizedTablesExistAndBackfillMigratesLegacyWorkspaceIdempotently() throws Exception {
        for (String table : NORMALIZED_TABLES) {
            Integer count = jdbc.queryForObject("""
                SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
                """, Integer.class, table);
            assertThat(count).as("Expected table %s", table).isEqualTo(1);
        }

        accounts.create(emailA, "User A", "hash-a", "genZ");
        accounts.create(emailB, "User B", "hash-b", "genZ");

        Long userAId = jdbc.queryForObject("SELECT id FROM user_account WHERE email = ?", Long.class, emailA);
        Long userBId = jdbc.queryForObject("SELECT id FROM user_account WHERE email = ?", Long.class, emailB);

        var legacyWorkspace = json.readTree("""
            {
              "profile": { "cohort": "student", "path": "software", "reminders": true },
              "games": { "Logic Master": { "played": 1, "best": 80 } },
              "progress": {
                "events": { "focus:1": "focus", "game:logic-master": "game" },
                "focusSessions": { "focus:1": { "day": "2026-12-07", "minutes": 25 } }
              }
            }
            """);
        jdbc.update("""
            UPDATE user_account
            SET workspace = CAST(? AS JSON),
                workspace_migration_version = 0
            WHERE id = ?
            """, legacyWorkspace.toString(), userAId);

        int migrated = backfill.migratePendingAccounts();
        assertThat(migrated).isGreaterThanOrEqualTo(1);
        assertThat(backfill.migratePendingAccounts()).isZero();

        assertThat(profiles.findByUserId(userAId)).isPresent();
        assertThat(careerGoals.findAllByUserId(userAId)).hasSize(1);
        assertThat(gameResults.findAllByUserId(userAId)).hasSize(1);
        assertThat(xpTransactions.findAllByUserId(userAId)).hasSize(2);
        assertThat(achievements.findAllByUserId(userAId)).isNotEmpty();

        // Account-level isolation: User B has none of User A's normalized career/game/XP rows
        assertThat(careerGoals.findAllByUserId(userBId)).isEmpty();
        assertThat(gameResults.findAllByUserId(userBId)).isEmpty();
        assertThat(xpTransactions.findAllByUserId(userBId)).isEmpty();

        // Original workspace JSON is preserved
        String storedJson = jdbc.queryForObject("SELECT workspace FROM user_account WHERE id = ?", String.class, userAId);
        assertThat(storedJson).contains("Logic Master");
    }
}
