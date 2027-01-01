package com.mindfulstep.backend.activity;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
class PrivacyService {
    private final BrowserActivityJdbcRepository activity;
    private final BrowserActivityService browser;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final ObjectMapper json;

    PrivacyService(BrowserActivityJdbcRepository activity, BrowserActivityService browser, JdbcTemplate jdbc,
                   PasswordEncoder encoder, ObjectMapper json) {
        this.activity = activity;
        this.browser = browser;
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.json = json;
    }

    View view(String email) {
        return view(consent(owner(email, false)));
    }

    View update(String email, PrivacyController.Preference input) {
        long owner = owner(email, false);
        return view(browser.preferences(owner, input.monitoring(), input.paused(), input.excludedDomains(),
            input.shareWithAi(), input.revision()));
    }

    @Transactional
    int clearBrowsing(String email) {
        long owner = owner(email, true);
        activity.consent(owner).orElseThrow(PrivacyService::unavailable);
        int deleted = activity.deleteHistory(owner, Instant.now());
        deleted += jdbc.update("DELETE FROM browser_activity WHERE user_id = ? AND source = 'manual'", owner);
        jdbc.update("DELETE FROM daily_usage_summary WHERE user_id = ?", owner);
        jdbc.update("""
            UPDATE user_account SET workspace = JSON_REMOVE(COALESCE(workspace, JSON_OBJECT()),
              '$.browsing.apps', '$.browsing.estimates', '$.dailyUsage'),
              workspace_privacy_version = workspace_privacy_version + 1 WHERE id = ?
            """, owner);
        return deleted;
    }

    @Transactional
    int clearConversations(String email) {
        long owner = owner(email, true);
        int deleted = jdbc.update("DELETE FROM chat_conversation WHERE user_id = ?", owner);
        jdbc.update("""
            UPDATE user_account SET workspace = JSON_SET(
                JSON_REMOVE(COALESCE(workspace, JSON_OBJECT()), '$.companion', '$.profile.genZJourney.chat'),
                '$.mochi', JSON_OBJECT('threads', JSON_ARRAY(),
                    'avatar', COALESCE(JSON_UNQUOTE(JSON_EXTRACT(workspace, '$.mochi.avatar')), 'sprout'),
                    'revision', COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(workspace, '$.mochi.revision')) AS UNSIGNED), 0) + 1)),
                workspace_privacy_version = workspace_privacy_version + 1 WHERE id = ?
            """, owner);
        return deleted;
    }

    @Transactional(readOnly = true)
    Map<String, Object> export(String email) {
        long owner = owner(email, false);
        var result = new LinkedHashMap<String, Object>();
        result.put("exportedAt", Instant.now());
        jdbc.query("""
            SELECT email, preferred_name, experience, terms_accepted_at, workspace
            FROM user_account WHERE id = ?
            """, row -> {
            result.put("account", Map.of("email", row.getString(1), "name", row.getString(2),
                "experience", row.getString(3), "termsAcceptedAt", row.getTimestamp(4).toInstant()));
            result.put("workspace", row.getString(5) == null ? json.createObjectNode() : json.readTree(row.getString(5)));
        }, owner);
        result.put("privacy", view(consent(owner)));
        result.put("browsingHistory", jdbc.queryForList("""
            SELECT entry_uuid, domain_or_app, category, activity_date, duration_minutes, source,
                started_at, ended_at, active_milliseconds
            FROM browser_activity WHERE user_id = ? ORDER BY activity_date, started_at
            """, owner));
        result.put("websiteCategories", activity.categories(owner));
        result.put("manualUsage", jdbc.queryForList("""
            SELECT summary_date, phone_minutes, estimated_minutes, social_minutes, learning_minutes, source
            FROM daily_usage_summary WHERE user_id = ? ORDER BY summary_date
            """, owner));
        result.put("conversations", jdbc.queryForList("""
            SELECT c.thread_uuid, c.channel, c.title, c.avatar, m.role, m.content, m.sent_at
            FROM chat_conversation c LEFT JOIN chat_message m ON m.conversation_id = c.id AND m.user_id = c.user_id
            WHERE c.user_id = ? ORDER BY c.id, m.sent_at, m.id
            """, owner));
        var guidance = jdbc.queryForList("SELECT guidance_state FROM career_guidance WHERE user_id = ?", String.class, owner);
        if (!guidance.isEmpty()) result.put("careerGuidance", json.readTree(guidance.get(0)));
        result.put("learningAndRewards", Map.of(
            "focusSessions", jdbc.queryForList("""
                SELECT session_date, duration_minutes, context_label, status, started_at, ended_at, verified
                FROM focus_session WHERE user_id = ?
                """, owner),
            "gameRounds", jdbc.queryForList("""
                SELECT game_name, played_at, played_day, score, correct_count, answered_count
                FROM educational_game_round WHERE user_id = ?
                """, owner),
            "xp", jdbc.queryForList("""
                SELECT event_type, xp_amount, awarded_date FROM xp_transaction WHERE user_id = ?
                """, owner),
            "achievements", jdbc.queryForList("""
                SELECT achievement_code, title, unlocked_at FROM user_achievement WHERE user_id = ?
                """, owner),
            "cyberPet", jdbc.queryForList("SELECT cyber_pet_stage FROM user_profile WHERE user_id = ?", owner)));
        result.put("savedResources", jdbc.queryForList("SELECT * FROM saved_educational_resource WHERE user_id = ?", owner));
        result.put("detoxPlan", jdbc.queryForList("SELECT * FROM detox_plan WHERE user_id = ?", owner));
        return result;
    }

    @Transactional
    void deleteAccount(String email, String password) {
        long owner = owner(email, true);
        var hash = jdbc.queryForObject("SELECT password_hash FROM user_account WHERE id = ?", String.class, owner);
        if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72 || !encoder.matches(password, hash)) {
            throw new InvalidPassword();
        }
        jdbc.update("DELETE FROM user_account WHERE id = ?", owner);
    }

    private long owner(String email, boolean lock) {
        return activity.account(email, lock)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to continue."));
    }

    private BrowserActivityJdbcRepository.Consent consent(long owner) {
        return activity.consent(owner, false).orElseThrow(PrivacyService::unavailable);
    }

    private static View view(BrowserActivityJdbcRepository.Consent consent) {
        return new View(consent.granted(), consent.paused(), consent.domains(), consent.shareWithAi(), consent.revision());
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Privacy preferences are unavailable.");
    }

    record View(boolean monitoring, boolean paused, List<String> excludedDomains, boolean shareWithAi, long revision) {}

    static final class InvalidPassword extends ResponseStatusException {
        InvalidPassword() { super(HttpStatus.FORBIDDEN, "The password could not be verified."); }
    }
}
