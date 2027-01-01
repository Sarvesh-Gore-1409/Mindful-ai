package com.mindfulstep.backend.activity;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.mindfulstep.backend.account.AccountStore;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

@Tag("integration")
@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "integration"})
class BrowserActivityIntegrationTest {
    private final String email = UUID.randomUUID() + "@example.test";
    private final String verifier = "V".repeat(43);
    private String token;
    private long revision;

    @Autowired AccountStore accounts;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired org.springframework.security.crypto.password.PasswordEncoder passwords;

    @BeforeEach
    void connectExtension() throws Exception {
        accounts.create(email, "Activity test", "synthetic-hash", "genZ");
        String digest = Base64.getUrlEncoder().withoutPadding().encodeToString(
            MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        var pair = mvc.perform(post("/api/v1/auth/extension/pair").with(user(email)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content("""
                {"accountEmail":"%s","challenge":"%s"}
                """.formatted(email, digest))).andExpect(status().isOk()).andReturn();
        String code = json.readTree(pair.getResponse().getContentAsString()).path("data").path("code").asString();
        var exchanged = mvc.perform(post("/api/v1/extension/exchange").contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"code":"%s","verifier":"%s"}
                """.formatted(code, verifier))).andExpect(status().isOk()).andReturn();
        token = json.readTree(exchanged.getResponse().getContentAsString()).path("data").path("token").asString();
        consent(true, false, "");
        jdbc.update("""
            UPDATE user_consent SET activity_allowed_since = UTC_TIMESTAMP(6) - INTERVAL 2 DAY
            WHERE user_id = (SELECT id FROM user_account WHERE email = ?)
            """, email);
    }

    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM user_account WHERE email = ?", email);
    }

    @Test
    void acceptsAndDeduplicatesBatchesReportsInUserTimezoneAndDeletesOnlyMeasuredRows() throws Exception {
        Instant end = Instant.now().minusSeconds(2);
        Instant start = end.minusSeconds(10);
        String id = UUID.randomUUID().toString();
        String event = """
            {"eventId":"%s","domain":"learn.example.org","category":"educational",
             "startedAt":"%s","endedAt":"%s","activeMilliseconds":10000}
            """.formatted(id, start, end);
        String batch = "{\"events\":[" + event + "]}";

        mvc.perform(post("/api/v1/activity/sync").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(batch))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.acceptedEventIds[0]").value(id));
        mvc.perform(post("/api/v1/activity/sync").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(batch))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.duplicateEventIds[0]").value(id));

        String today = LocalDate.now(ZoneOffset.UTC).toString();
        mvc.perform(get("/api/v1/activity/daily").with(user(email)).param("date", today).param("timezone", "UTC"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totals.activeMilliseconds").value(10_000))
            .andExpect(jsonPath("$.data.totals.educationalMilliseconds").value(10_000));
        mvc.perform(get("/api/v1/activity/weekly").with(user(email)).param("startDate", today).param("timezone", "UTC"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.buckets.length()").value(7));
        mvc.perform(get("/api/v1/activity/monthly").with(user(email)).param("month", today.substring(0, 7)).param("timezone", "UTC"))
            .andExpect(status().isOk());
        mvc.perform(get("/api/v1/activity/top-websites").with(user(email)).param("startDate", today).param("endDate", today)
                .param("timezone", "UTC"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].domain").value("learn.example.org"));

        String other = UUID.randomUUID() + "@example.test";
        accounts.create(other, "Other", "synthetic-hash", "freely");
        mvc.perform(get("/api/v1/activity/daily").with(user(other)).param("date", today).param("timezone", "UTC"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totals.activeMilliseconds").value(0));
        jdbc.update("DELETE FROM user_account WHERE email = ?", other);

        jdbc.update("""
            INSERT INTO browser_activity(user_id, entry_uuid, domain_or_app, category, activity_date, duration_minutes, source)
            SELECT id, ?, 'phone usage', 'other', ?, 30, 'manual' FROM user_account WHERE email = ?
            """, UUID.randomUUID().toString(), LocalDate.now(), email);
        mvc.perform(delete("/api/v1/activity/history").with(user(email)).with(csrf()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.deletedEntries").value(1));
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("""
            SELECT COUNT(*) FROM browser_activity b JOIN user_account a ON a.id=b.user_id
            WHERE a.email=? AND b.source='manual'
            """, Integer.class, email)).isEqualTo(1);
    }

    @Test
    void enforcesConsentExclusionsAndCustomCategories() throws Exception {
        Instant end = Instant.now().minusSeconds(2);
        Instant start = end.minusSeconds(10);
        String excludedId = UUID.randomUUID().toString();
        consent(true, false, "private.example.org");
        String excluded = event(excludedId, "mail.private.example.org", start, end);
        mvc.perform(post("/api/v1/activity/sync").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"events\":[" + excluded + "]}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.discardedEventIds[0]").value(excludedId));

        consent(true, false, "");
        String valid = event(UUID.randomUUID().toString(), "learn.example.org", start, end);
        mvc.perform(post("/api/v1/activity/sync").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"events\":[" + valid + "]}"))
            .andExpect(status().isOk());
        mvc.perform(patch("/api/v1/activity/extension-categories").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"categories\":[{\"domain\":\"learn.example.org\",\"category\":\"social-media\"}]}"))
            .andExpect(status().isOk());
        mvc.perform(get("/api/v1/activity/daily").with(user(email))
                .param("date", LocalDate.now(ZoneOffset.UTC).toString()).param("timezone", "UTC"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totals.recreationalMilliseconds").value(10_000));

        consent(false, true, "");
        String blocked = event(UUID.randomUUID().toString(), "learn.example.org", start, end);
        mvc.perform(post("/api/v1/activity/sync").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"events\":[" + blocked + "]}"))
            .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/activity/daily").header("Authorization", "Bearer " + token))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void approvesMeasuredPlanAndGatesStudyReminders() throws Exception {
        String url = "/api/v1/detox";
        String check = url + "/extension/check";
        String domain = "{\"domain\":\"fun.example.org\",\"category\":\"entertainment\"}";
        mvc.perform(get(url)).andExpect(status().isUnauthorized());
        mvc.perform(post(check).with(user(email)).contentType(MediaType.APPLICATION_JSON).content(domain))
            .andExpect(status().isUnauthorized());
        Instant at = LocalDate.now(ZoneOffset.UTC).minusDays(1).atTime(16, 0).toInstant(ZoneOffset.UTC);
        var events = new java.util.ArrayList<String>();
        for (int i = 0; i < 18; i++) {
            Instant start = at.plusSeconds(40L * i);
            events.add("""
                {"eventId":"%s","domain":"fun.example.org","category":"entertainment",
                 "startedAt":"%s","endedAt":"%s","activeMilliseconds":40000}
                """.formatted(UUID.randomUUID(), start, start.plusSeconds(40)));
        }
        mvc.perform(post("/api/v1/activity/sync").header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content("{\"events\":[" + String.join(",", events) + "]}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.acceptedEventIds.length()").value(18));
        mvc.perform(get(url).with(user(email))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.baselineMinutes").value(12))
            .andExpect(jsonPath("$.data.distractionHours[0]").value("16:00"))
            .andExpect(jsonPath("$.data.plan").doesNotExist());
        String approval = "{\"accountEmail\":\"%s\",\"timezone\":\"UTC\",\"targets\":[12,11,10]}".formatted(email);
        mvc.perform(post(url + "/approve").with(user(email)).contentType(MediaType.APPLICATION_JSON).content(approval))
            .andExpect(status().isForbidden());
        mvc.perform(post(url + "/approve").with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(approval.replace(email, "other@example.test"))).andExpect(status().isForbidden());
        mvc.perform(post(url + "/approve").with(user(email)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(approval)).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.plan.targets[0]").value(12));
        mvc.perform(get(url).with(user(email))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.plan.week").value(1));
        mvc.perform(post(url + "/suggestion").with(user(email)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"accountEmail\":\"%s\",\"timezone\":\"UTC\"}".formatted(email)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.source").value("rules"));
        mvc.perform(get(url).header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());

        var timetable = json.createObjectNode();
        var now = java.time.ZonedDateTime.now(ZoneOffset.UTC);
        timetable.putObject("settings").put("timeZone", now.getHour() == 23 ? "Asia/Kolkata" : "UTC");
        var week = timetable.putArray("week");
        for (int i = 0; i < 7; i++) {
            week.addArray().addObject().put("start", "00:00").put("end", "23:59").put("kind", "learning");
        }
        accounts.save(email, "timetable", timetable);
        consent(true, false, "example.org");
        checkReminder(check, domain).andExpect(jsonPath("$.data.reason").doesNotExist());
        consent(true, false, "");
        checkReminder(check, domain).andExpect(jsonPath("$.data.reason").value("study"));
        checkReminder(check, domain).andExpect(jsonPath("$.data.reason").doesNotExist());
        mvc.perform(patch(url + "/plan").with(user(email)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"accountEmail\":\"%s\",\"paused\":true}".formatted(email)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.plan.paused").value(true));
        consent(false, true, "");
        mvc.perform(get(url).with(user(email))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.monitoring").value(false))
            .andExpect(jsonPath("$.data.today.actualMinutes").doesNotExist());
    }

    @Test
    void reportsMeasuredAndManualDataSeparatelyWithAccountIsolation() throws Exception {
        String path = "/api/v1/analytics";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).with(user(email)).param("timezone", "bad/timezone")).andExpect(status().isBadRequest());

        Instant at = Instant.now().minusSeconds(40);
        LocalDate day = LocalDate.ofInstant(at, ZoneOffset.UTC);
        long owner = jdbc.queryForObject("SELECT id FROM user_account WHERE email = ?", Long.class, email);
        for (int offset : new int[]{0, 5}) {
            Instant start = at.plusSeconds(offset);
            jdbc.update("""
                INSERT INTO browser_activity(user_id, entry_uuid, domain_or_app, category, activity_date,
                    duration_minutes, source, started_at, ended_at, active_milliseconds)
                VALUES (?, ?, 'resource.example.org', 'educational', ?, 0, 'extension', ?, ?, 30000)
                """, owner, UUID.randomUUID().toString(), day, start.atOffset(ZoneOffset.UTC).toLocalDateTime(),
                start.plusSeconds(30).atOffset(ZoneOffset.UTC).toLocalDateTime());
        }
        jdbc.update("""
            INSERT INTO daily_usage_summary(user_id, summary_date, phone_minutes, source)
            VALUES (?, ?, 45, 'manual_daily')
            """, owner, day);
        jdbc.update("""
            INSERT INTO focus_session(user_id, session_key, session_date, duration_minutes, verified)
            VALUES (?, 'test-verified', ?, 25, 1), (?, 'test-legacy', ?, 60, 0)
            """, owner, day, owner, day);
        jdbc.update("""
            INSERT INTO timetable_activity(user_id, entry_key, day_of_week, activity_date, start_time, end_time, label,
                kind, completion_status)
            VALUES (?, 'log:lesson-1', ?, ?, '09:00', '10:00', 'Study', 'learning', 'completed'),
                (?, 'log:lesson-2', ?, ?, '09:30', '10:30', 'Study', 'learning', 'completed')
            """, owner, day.getDayOfWeek().getValue() - 1, day, owner, day.getDayOfWeek().getValue() - 1, day);
        jdbc.update("INSERT INTO career_guidance(user_id, guidance_state) VALUES (?, CAST(? AS JSON))",
            owner, """
                {"selectedCareerId":"software","roadmaps":{"software":{"weeklyMinutes":140,"lessons":[
                    {"status":"completed","completedAt":"%s"},
                    {"status":"completed"},
                    {"status":"not_started"}
                ]}}}
                """.formatted(at));
        jdbc.update("""
            INSERT INTO educational_game_round(user_id, game_name, played_at, played_day, score, correct_count, answered_count)
            VALUES (?, 'Math Sprint', ?, ?, 75, 3, 4), (?, 'Math Sprint', ?, ?, 100, 4, 4)
            """, owner, at.atOffset(ZoneOffset.UTC).toLocalDateTime(), day, owner,
            at.plusSeconds(1).atOffset(ZoneOffset.UTC).toLocalDateTime(), day);
        mvc.perform(get(path).with(user(email)).param("period", "weekly").param("timezone", "UTC"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.days.length()").value(7))
            .andExpect(jsonPath("$.data.totals.browserMinutes").value(0.58))
            .andExpect(jsonPath("$.data.totals.manualPhoneMinutes").value(45))
            .andExpect(jsonPath("$.data.totals.reportedFocusMinutes").value(60))
            .andExpect(jsonPath("$.data.totals.focusMinutes").value(25))
            .andExpect(jsonPath("$.data.totals.learningMinutes").value(90))
            .andExpect(jsonPath("$.data.roadmap.completed").value(2))
            .andExpect(jsonPath("$.data.roadmap.completedInPeriod").value(1))
            .andExpect(jsonPath("$.data.games[0].rounds").value(2))
            .andExpect(jsonPath("$.data.games[0].correct").value(7))
            .andExpect(jsonPath("$.data.topWebsites[0].domain").value("resource.example.org"));
        mvc.perform(get(path).with(user(email)).param("period", "monthly")).andExpect(status().isOk());

        String other = UUID.randomUUID() + "@example.test";
        accounts.create(other, "Analytics test", "synthetic-hash", "freely");
        try {
            mvc.perform(get(path).with(user(other)).param("period", "daily")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.topWebsites.length()").value(0))
                .andExpect(jsonPath("$.data.focusScore.value").doesNotExist())
                .andExpect(jsonPath("$.data.totals.manualPhoneMinutes").doesNotExist());
        } finally {
            jdbc.update("DELETE FROM user_account WHERE email = ?", other);
        }
    }

    private org.springframework.test.web.servlet.ResultActions checkReminder(String path, String body) throws Exception {
        return mvc.perform(post(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk());
    }

    private void consent(boolean granted, boolean paused, String excluded) throws Exception {
        String list = excluded.isBlank() ? "[]" : "[\"" + excluded + "\"]";
        mvc.perform(patch("/api/v1/activity/consent").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"consentGranted\":" + granted + ",\"trackingPaused\":" + paused
                    + ",\"excludedDomains\":" + list + ",\"revision\":" + revision + "}"))
            .andExpect(status().isOk());
        revision++;
    }

    @Test
    void webWithdrawalPreventsSynchronizationAndStaleRestoration() throws Exception {
        var batch = "{\"events\":[" + event(UUID.randomUUID().toString(), "learn.example.org",
            Instant.now().minusSeconds(12), Instant.now().minusSeconds(2)) + "]}";
        mvc.perform(patch("/api/v1/privacy").with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"accountEmail":"%s","monitoring":false,"paused":true,"excludedDomains":[],"shareWithAi":false,"revision":%d}
                """.formatted(email, revision)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.monitoring").value(false));
        mvc.perform(patch("/api/v1/activity/consent").header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content("""
                {"consentGranted":true,"trackingPaused":false,"excludedDomains":[],"revision":%d}
                """.formatted(revision))).andExpect(status().isConflict());
        mvc.perform(put("/api/v1/auth/workspace/profile").with(user(email)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"value\":{\"privacy\":{\"consent\":true,\"paused\":false,\"shareWithAi\":true}}}"))
            .andExpect(status().isOk());
        mvc.perform(get("/api/v1/privacy").with(user(email))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.monitoring").value(false)).andExpect(jsonPath("$.data.shareWithAi").value(false));
        mvc.perform(get("/api/v1/activity/consent").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.allowedSince").doesNotExist());
        mvc.perform(post("/api/v1/activity/sync").header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(batch)).andExpect(status().isForbidden());
    }

    private static String event(String id, String domain, Instant start, Instant end) {
        return """
            {"eventId":"%s","domain":"%s","category":"educational","startedAt":"%s","endedAt":"%s","activeMilliseconds":10000}
            """.formatted(id, domain, start, end);
    }

    @Test
    void exportsOnlyOwnedDataAndDeletesAccountsWithPasswordConfirmation() throws Exception {
        String other = UUID.randomUUID() + "@example.test";
        accounts.create(other, "Other private marker", "synthetic-hash", "millennial");
        String password = "long-test-password";
        jdbc.update("UPDATE user_account SET password_hash = ? WHERE email = ?", passwords.encode(password), email);
        try {
            var login = mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password)))
                .andExpect(status().isOk()).andReturn();
            var priorSession = (org.springframework.mock.web.MockHttpSession) login.getRequest().getSession(false);
            accounts.save(email, "companion", json.readTree("""
                {"messages":[{"speaker":"user","content":"owned private marker"}]}
                """));
            mvc.perform(get("/api/v1/privacy/export")).andExpect(status().isUnauthorized());
            mvc.perform(get("/api/v1/privacy/export").with(user(email)))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.account.email").value(email))
                .andExpect(content().string(org.hamcrest.Matchers.allOf(
                    org.hamcrest.Matchers.containsString("owned private marker"),
                    org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("Other private marker")),
                    org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("password_hash")))));

            mvc.perform(delete("/api/v1/privacy/conversations").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"accountEmail\":\"%s\"}".formatted(email)))
                .andExpect(status().isOk());
            mvc.perform(put("/api/v1/auth/workspace/companion").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"value\":{\"messages\":[]},\"privacyVersion\":0}"))
                .andExpect(status().isConflict());
            mvc.perform(get("/api/v1/privacy/export").with(user(email))).andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.not(
                    org.hamcrest.Matchers.containsString("owned private marker"))));

            mvc.perform(delete("/api/v1/privacy/account").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"%s\",\"password\":\"wrong-password\"}".formatted(email)))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.errorCode").value("INVALID_CURRENT_PASSWORD"));
            mvc.perform(delete("/api/v1/privacy/account").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"%s\",\"password\":\"%s\"}".formatted(other, password)))
                .andExpect(status().isForbidden());
            mvc.perform(delete("/api/v1/privacy/account").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"%s\",\"password\":\"%s\"}".formatted(email, password)))
                .andExpect(status().isOk());
            mvc.perform(get("/api/v1/activity/consent").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
            org.assertj.core.api.Assertions.assertThat(accounts.find(other)).isPresent();
            accounts.create(email, "Replacement", "synthetic-hash", "genZ");
            mvc.perform(get("/api/v1/privacy/export").session(priorSession)).andExpect(status().isUnauthorized());
        } finally {
            jdbc.update("DELETE FROM user_account WHERE email = ?", other);
        }
    }
}
