package com.mindfulstep.backend.timetable;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.ai.AiServiceClient;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Tag("integration")
@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "integration"})
class TimetableIntegrationTest {
    private final String email = UUID.randomUUID() + "@example.test";
    private final String other = UUID.randomUUID() + "@example.test";

    @Autowired AccountStore accounts;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean AiServiceClient ai;

    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM user_account WHERE email IN (?, ?)", email, other);
    }

    @Test
    void persistsCareerLinkedTimetableInMysqlAndUnlocksArcadeOnGoldenCompletion() throws Exception {
        accounts.create(email, "Maya", "fixture-hash", "genZ");
        accounts.create(other, "Evan", "fixture-hash", "genX");
        when(ai.career(eq(email), any())).thenReturn(Optional.empty());
        when(ai.timetableSuggestion(eq(email), any())).thenReturn(Optional.empty());

        // Set career goal + roadmap
        mvc.perform(post("/api/v1/career/recommendations").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"questionnaire":{"education":"school","subjects":["computing","mathematics"],
                     "interests":["technology"],"skills":["Programming"],"aspiration":"software",
                     "weeklyMinutes":90,"method":"video"},"useGemini":false,"accountEmail":"%s"}
                    """.formatted(email)))
            .andExpect(status().isOk());
        mvc.perform(post("/api/v1/career/select").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"careerId\":\"software\",\"confirmed\":true,\"accountEmail\":\"%s\"}".formatted(email)))
            .andExpect(status().isOk());
        mvc.perform(post("/api/v1/roadmap/generate").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"careerId\":\"software\",\"useGemini\":false,\"accountEmail\":\"%s\"}".formatted(email)))
            .andExpect(status().isOk());

        // Generate draft (must NOT persist yet)
        var draftResult = mvc.perform(post("/api/v1/timetable/generate").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"accountEmail":"%s","preferred":"evening","useGemini":false,
                     "settings":{"wake":"07:00","sleep":"22:30","learning":45,"recreation":30,"commute":0,
                     "preferred":"evening","commitments":[],"timeZone":"UTC"}}
                    """.formatted(email)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.approved").value(false))
            .andExpect(jsonPath("$.data.draft").value(true))
            .andExpect(jsonPath("$.data.goldenRecommendation.careerId").value("software"))
            .andExpect(jsonPath("$.data.goldenRecommendation.conceptId").value("software-programming"))
            .andReturn();

        Integer countBeforeApprove = jdbc.queryForObject(
            "SELECT COUNT(*) FROM timetable_activity ta JOIN user_account ua ON ua.id = ta.user_id WHERE ua.email = ?",
            Integer.class, email
        );
        assertThat(countBeforeApprove).isZero();

        // Approve & persist to MySQL
        JsonNode draftData = json.readTree(draftResult.getResponse().getContentAsString()).path("data");
        String savePayload = json.writeValueAsString(json.createObjectNode()
            .put("accountEmail", email)
            .put("confirmed", true)
            .set("settings", draftData.path("settings")));
        var saveObj = (tools.jackson.databind.node.ObjectNode) json.readTree(savePayload);
        saveObj.set("week", draftData.path("week"));

        var savedResult = mvc.perform(put("/api/v1/timetable").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(saveObj)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.approved").value(true))
            .andReturn();

        JsonNode savedData = json.readTree(savedResult.getResponse().getContentAsString()).path("data");
        int dayIdx = LocalDate.now(ZoneOffset.UTC).getDayOfWeek().getValue() - 1;
        String goldenActivityId = null;
        int goldenMinutes = 0;
        for (JsonNode row : savedData.path("week").path(dayIdx)) {
            if ("golden".equals(row.path("category").asString(""))) {
                goldenActivityId = row.path("activityId").asString();
                goldenMinutes = (int) java.time.Duration.between(LocalTime.parse(row.path("start").asString()),
                    LocalTime.parse(row.path("end").asString())).toMinutes();
                assertThat(goldenActivityId).matches("\\d+");
                assertThat(row.path("learningConcept").path("id").asString()).isEqualTo("software-programming");
                assertThat(row.path("resource").path("url").asString()).contains("ocw.mit.edu");
                break;
            }
        }
        assertThat(goldenActivityId).isNotNull();

        // Verify normalized timetable_activity persisted concept & resource
        Integer normalizedGolden = jdbc.queryForObject(
            """
            SELECT COUNT(*) FROM timetable_activity ta
            JOIN user_account ua ON ua.id = ta.user_id
            WHERE ua.email = ? AND ta.concept_id = 'software-programming' AND ta.resource_url IS NOT NULL
            """,
            Integer.class, email
        );
        assertThat(normalizedGolden).isGreaterThan(0);

        // Arcade locked before Golden completion
        mvc.perform(get("/api/v1/auth/arcade").with(user(email)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.unlocked").value(false))
            .andExpect(jsonPath("$.data.remainingMs").value(900000));

        // Complete today's Golden Study Block via numeric DB id
        mvc.perform(patch("/api/v1/timetable/activities/" + goldenActivityId + "/status")
                .with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"%s\",\"status\":\"completed\",\"date\":\"%s\"}"
                    .formatted(email, LocalDate.now(ZoneOffset.UTC))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.approved").value(true));

        // Verify cross-account isolation on numeric activityId
        mvc.perform(patch("/api/v1/timetable/activities/" + goldenActivityId + "/status")
                .with(user(other)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"%s\",\"status\":\"skipped\"}".formatted(other)))
            .andExpect(status().isNotFound());

        mvc.perform(get("/api/v1/auth/arcade").with(user(email)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.unlocked").value(false));
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        jdbc.update("""
            INSERT INTO focus_session(user_id, session_key, session_date, duration_minutes, started_at, ended_at, verified)
            SELECT id, 'timetable-focus-test', ?, ?, ?, ?, 1 FROM user_account WHERE email = ?
            """, today, goldenMinutes, today.atStartOfDay(), today.atStartOfDay().plusMinutes(goldenMinutes), email);

        // The completion mark and verified focus minutes unlock the full allowance.
        mvc.perform(get("/api/v1/auth/arcade").with(user(email)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.unlocked").value(true))
            .andExpect(jsonPath("$.data.remainingMs").value(900000));
    }
}
