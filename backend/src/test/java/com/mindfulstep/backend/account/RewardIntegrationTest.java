package com.mindfulstep.backend.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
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
class RewardIntegrationTest {
    private static final String REWARDS = "/api/v1/auth/rewards";
    private final String email = UUID.randomUUID() + "@example.test";
    private final String student = UUID.randomUUID() + "@example.test";
    @Autowired AccountStore accounts;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @BeforeEach
    void prepare() {
        accounts.create(email, "Rewards test", "synthetic hash", "genX");
        accounts.create(student, "Arcade test", "synthetic hash", "genZ");
    }

    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM user_account WHERE email IN (?, ?)", email, student);
    }

    @Test
    void clientCannotInventXpAndServerTimerCountsOnce() throws Exception {
        mvc.perform(get(REWARDS)).andExpect(status().isUnauthorized());
        accounts.save(email, "profile", json.readTree("{\"path\":\"software\"}"));
        mvc.perform(put("/api/v1/auth/workspace/progress").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("""
                    {"value":{"events":{"focus:555":"focus","offline:789":"offline","weekly:sample":"weekly",
                    "milestone:software-0":"milestone"},
                    "focusSessions":{"focus:555":{"day":"2026-12-07","minutes":180}}}}
                    """)).andExpect(status().isOk());
        mvc.perform(get(REWARDS).with(user(email))).andExpect(jsonPath("$.data.points").value(0));

        var id = UUID.randomUUID();
        mvc.perform(post(REWARDS + "/timer").with(user(email))
            .contentType(MediaType.APPLICATION_JSON).content(timer(email, id, "focus", "start")))
            .andExpect(status().isForbidden());
        command(email, student, id, "focus", "start").andExpect(status().isForbidden());
        command(email, email, id, "focus", "start").andExpect(status().isOk());
        command(email, email, UUID.randomUUID(), "offline", "start").andExpect(status().isConflict());
        command(email, email, id, "focus", "finish")
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.completed").value(false));
        jdbc.update("""
            UPDATE reward_timer SET started_ms = started_ms - ?, running_since_ms = running_since_ms - ?
            WHERE timer_id = ?
            """, 61_000, 61_000, id.toString());
        for (int i = 0; i < 2; i++) {
            command(email, email, id, "focus", "finish")
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.completed").value(true));
        }
        mvc.perform(get(REWARDS).with(user(email))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.points").value(25)).andExpect(jsonPath("$.data.pet.stage").value(1))
            .andExpect(jsonPath("$.data.achievements[?(@ == 'First Focus')]").isNotEmpty());
        mvc.perform(get(REWARDS).with(user(student))).andExpect(jsonPath("$.data.points").value(0));
        assertThat(count(email, "focus_session")).isEqualTo(1);
        assertThat(count(email, "xp_transaction")).isEqualTo(1);
    }

    @Test
    void verifiesAnswersAndAwardsFirstCompletionOnce() throws Exception {
        score(email, game("Logic Master", 1, Instant.now())).andExpect(status().isForbidden());
        startRound(email, "reaction-time", null).andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/auth/game-rounds").with(user(email))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"game\":\"logic-master\",\"accountEmail\":\""+email+"\"}")).andExpect(status().isForbidden());

        String id = startId(email, "logic-master", null);
        round(student, id, "/finish", "").andExpect(status().isNotFound());
        round(email, id, "/answer", ",\"index\":2,\"choice\":0").andExpect(status().isConflict());
        round(email, id, "/finish", "").andExpect(status().isBadRequest());
        age(id);
        round(email, id, "/finish", "").andExpect(status().isConflict());
        playQuiz(email, id);
        round(email, id, "/finish", "").andExpect(status().isOk())
            .andExpect(jsonPath("$.data.score").value(100)).andExpect(jsonPath("$.data.xp").value(20));
        round(email, id, "/finish", "").andExpect(status().isOk()).andExpect(jsonPath("$.data.xp").value(20));
        String second = startId(email, "logic-master", null);
        age(second);
        playQuiz(email, second);
        round(email, second, "/finish", "").andExpect(status().isOk()).andExpect(jsonPath("$.data.xp").value(0));
        mvc.perform(get(REWARDS).with(user(email))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.points").value(20)).andExpect(jsonPath("$.data.pet.actions").value(0));
        mvc.perform(get("/api/v1/auth/me").with(user(email))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.workspace.games['Logic Master'].played").value(2));
        assertThat(count(email, "educational_game_round")).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT score FROM educational_game_round WHERE verification_id = ?", Integer.class, id))
            .isEqualTo(100);
        assertThat(count(email, "xp_transaction")).isEqualTo(1);

        String expired = startId(email, "logic-master", null);
        jdbc.update("UPDATE verified_game_session SET expires_ms = 1 WHERE id = ?", expired);
        round(email, expired, "/answer", ",\"index\":0,\"choice\":0").andExpect(status().isGone());
        round(email, expired, "/finish", "").andExpect(status().isGone());
    }

    @Test
    void requiresActiveGenZAllowanceForStartingAndFinishing() throws Exception {
        var day = LocalDate.now(ZoneOffset.UTC);
        String lease = UUID.randomUUID().toString();
        startRound(student, "logic-master", lease).andExpect(status().isForbidden());
        markStudy(day);
        verifiedStudy(day);
        startArcade("/api/v1/auth/arcade", lease).andExpect(jsonPath("$.data.active").value(true));
        startRound(student, "logic-master", UUID.randomUUID().toString()).andExpect(status().isForbidden());
        String id = startId(student, "logic-master", lease);
        age(id);
        playQuiz(student, id);
        jdbc.update("UPDATE arcade_allowance SET used_ms = 900000 WHERE email = ?", student);
        round(student, id, "/finish", "").andExpect(status().isForbidden());
        assertThat(count(student, "educational_game_round")).isZero();
        assertThat(count(student, "xp_transaction")).isZero();
    }

    @Test
    void verifiesSudokuAndHiddenMemoryCards() throws Exception {
        var started = startRound(email, "sudoku", null).andExpect(status().isOk()).andReturn();
        var round = json.readTree(started.getResponse().getContentAsString()).path("data");
        String id = round.path("id").asString();
        int shift = round.path("board").path(0).asInt() - 1;
        var grid = java.util.Arrays.stream(new int[]{1,2,3,4,3,4,1,2,2,1,4,3,4,3,2,1})
            .map(n -> (n + shift - 1) % 4 + 1).boxed().toList();
        age(id);
        round(email, id, "/finish", ",\"moves\":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]").andExpect(status().isBadRequest());
        round(email, id, "/finish", ",\"moves\":" + json.writeValueAsString(grid))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.score").value(100));
        String memory = startId(email, "memory-match", null);
        age(memory);
        var board = challenge(memory).path("board");
        round(email, memory, "/finish", "").andExpect(status().isBadRequest());
        round(email, memory, "/card", ",\"index\":1,\"position\":0").andExpect(status().isConflict());
        int index = 0;
        for (int card = 0; card < 4; card++) {
            for (int pos = 0; pos < 8; pos++) {
                if (board.path(pos).asInt() != card) continue;
                if (index > 0) jdbc.update("UPDATE verified_game_session SET answers = JSON_SET(answers, ?, 0) WHERE id = ?",
                    "$[" + (index - 1) + "].at", memory);
                round(email, memory, "/card", ",\"index\":" + index++ + ",\"position\":" + pos)
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.value").value(card));
            }
        }
        round(email, memory, "/finish", "").andExpect(status().isOk()).andExpect(jsonPath("$.data.score").value(100));
    }

    private org.springframework.test.web.servlet.ResultActions startRound(String owner, String slug, String lease) throws Exception {
        var body = json.createObjectNode().put("accountEmail", owner).put("game", slug);
        if (lease != null) body.put("lease", lease);
        return mvc.perform(post("/api/v1/auth/game-rounds").with(user(owner)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(body.toString()));
    }

    private String startId(String owner, String slug, String lease) throws Exception {
        var response = startRound(owner, slug, lease).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.questions[0].correct").doesNotExist()).andReturn().getResponse();
        return json.readTree(response.getContentAsString()).path("data").path("id").asString();
    }

    private org.springframework.test.web.servlet.ResultActions round(String owner, String id, String action, String fields) throws Exception {
        return mvc.perform(post("/api/v1/auth/game-rounds/" + id + action).with(user(owner)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content("{\"accountEmail\":\"" + owner + "\"" + fields + "}"));
    }

    private void age(String id) {
        jdbc.update("UPDATE verified_game_session SET started_ms = started_ms - 3000 WHERE id = ?", id);
    }

    private tools.jackson.databind.JsonNode challenge(String id) {
        return json.readTree(jdbc.queryForObject("SELECT challenge FROM verified_game_session WHERE id = ?", String.class, id));
    }

    private void playQuiz(String owner, String id) throws Exception {
        var questions = challenge(id).path("questions");
        for (int i = 0; i < questions.size(); i++) {
            if (i > 0) jdbc.update("UPDATE verified_game_session SET answers = JSON_SET(answers, ?, 0) WHERE id = ?",
                "$[" + (i - 1) + "].at", id);
            int correct = questions.path(i).path("correct").asInt();
            String answer = ",\"index\":" + i + ",\"choice\":";
            round(owner, id, "/answer", answer + correct).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.correct").value(true));
            round(owner, id, "/answer", answer + ((correct + 1) % 3)).andExpect(status().isConflict());
        }
    }

    @Test
    void sharesOneLeaseAndResetsItsAllowanceAndStudyEvidenceDaily() throws Exception {
        String path = "/api/v1/auth/arcade";
        LocalDate day = LocalDate.now(ZoneOffset.UTC);
        markStudy(day);
        String tab1 = UUID.randomUUID().toString();
        String tab2 = UUID.randomUUID().toString();
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(post(path).with(user(student)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(arcadeRequest(email, tab1))).andExpect(status().isForbidden());
        startArcade(path, tab1).andExpect(status().isOk()).andExpect(jsonPath("$.data.active").value(false));
        verifiedStudy(day);
        startArcade(path, tab1).andExpect(status().isOk()).andExpect(jsonPath("$.data.active").value(true));
        startArcade(path, tab2).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.active").value(false)).andExpect(jsonPath("$.data.occupied").value(true));
        jdbc.update("UPDATE arcade_allowance SET used_ms = 900000 WHERE email = ?", student);
        startArcade(path, tab1).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.remainingMs").value(0)).andExpect(jsonPath("$.data.active").value(false));
        jdbc.update("UPDATE arcade_allowance SET play_day = ? WHERE email = ?", day.minusDays(1), student);
        jdbc.update("""
            DELETE FROM focus_session WHERE user_id = (SELECT id FROM user_account WHERE email = ?)
            """, student);
        startArcade(path, tab2).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.day").value(day.toString()))
            .andExpect(jsonPath("$.data.remainingMs").value(900000)).andExpect(jsonPath("$.data.active").value(false));
    }

    private void markStudy(LocalDate day) {
        var timetable = json.createObjectNode();
        timetable.putObject("settings").put("timeZone", "UTC");
        var week = timetable.putArray("week");
        for (int i = 0; i < 7; i++) {
            week.addArray().addObject().put("kind", "learning").put("category", "golden")
                .put("label", "Golden Study Block").put("start", "15:00").put("end", "15:30");
        }
        timetable.putObject("activityLog").put(day + "|15:00|15:30|learning", "completed");
        accounts.save(student, "timetable", timetable);
    }

    private void verifiedStudy(LocalDate day) {
        jdbc.update("""
            INSERT INTO focus_session(user_id, session_key, session_date, duration_minutes, started_at, ended_at, verified)
            SELECT id, 'golden-focus-test', ?, 30, ?, ?, 1 FROM user_account WHERE email = ?
            """, day, day.atStartOfDay(), day.atTime(0, 30), student);
    }

    private org.springframework.test.web.servlet.ResultActions startArcade(String path, String session) throws Exception {
        return mvc.perform(post(path).with(user(student)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(arcadeRequest(student, session)));
    }

    private static String arcadeRequest(String owner, String session) {
        return "{\"zone\":\"UTC\",\"action\":\"START\",\"accountEmail\":\"%s\",\"session\":\"%s\"}"
            .formatted(owner, session);
    }

    private org.springframework.test.web.servlet.ResultActions command(String userEmail, String owner, UUID id,
            String kind, String action) throws Exception {
        return mvc.perform(post(REWARDS + "/timer").with(user(userEmail)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(timer(owner, id, kind, action)));
    }

    private static String timer(String owner, UUID id, String kind, String action) {
        return """
            {"accountEmail":"%s","id":"%s","kind":"%s","action":"%s","timezone":"UTC","minutes":1}
            """.formatted(owner, id, kind, action);
    }

    private org.springframework.test.web.servlet.ResultActions score(String owner, String input) throws Exception {
        return mvc.perform(put("/api/v1/auth/workspace/games").with(user(owner)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(input));
    }

    private static String game(String name, int played, Instant now) {
        return """
            {"value":{"%s":{"played":%d,"best":79,"lastRound":{"at":"%s","day":"%s","score":79,
            "answered":0,"correct":0,"xp":0,"concepts":[]}}}}
            """.formatted(name, played, now, LocalDate.ofInstant(now, ZoneOffset.UTC));
    }

    private int count(String owner, String table) {
        // Only fixed table names provided by the test.
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + table + " WHERE user_id = "
            + "(SELECT id FROM user_account WHERE email = ?)", Integer.class, owner);
    }
}
