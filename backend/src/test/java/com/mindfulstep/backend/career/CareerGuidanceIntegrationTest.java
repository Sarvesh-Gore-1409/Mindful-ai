package com.mindfulstep.backend.career;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.ai.AiServiceClient;
import com.mindfulstep.backend.ai.CareerAiRequest;
import java.util.List;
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

@Tag("integration")
@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "integration"})
class CareerGuidanceIntegrationTest {
    private final String email = UUID.randomUUID() + "@example.test";
    private final String other = UUID.randomUUID() + "@example.test";

    @Autowired AccountStore accounts;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @MockitoBean AiServiceClient ai;

    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM user_account WHERE email IN (?, ?)", email, other);
    }

    @Test
    void fallbackQuestionnaireAndRoadmapPersistWithoutExposingAnotherAccount() throws Exception {
        accounts.create(email, "Learner", "fixture-hash", "genZ");
        accounts.create(other, "Other learner", "fixture-hash", "millennial");
        when(ai.career(eq(email), any())).thenReturn(Optional.empty());
        mvc.perform(get("/api/v1/roadmap")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/career/recommendations").with(user(email))
                .contentType(MediaType.APPLICATION_JSON).content(questionnaire(true))).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/career/recommendations").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(questionnaire(true)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.recommendationSource").value("rules"))
            .andExpect(jsonPath("$.data.recommendations.length()").value(2))
            .andExpect(jsonPath("$.data.recommendations[0].id").value("software"))
            .andExpect(jsonPath("$.data.recommendations[0].degrees[0].status").value("future"));

        select(false).andExpect(status().isBadRequest());
        select(true).andExpect(status().isOk());
        select(true).andExpect(status().isConflict());

        when(ai.career(eq(email), argThat(request -> request.task().equals("roadmap"))))
            .thenReturn(Optional.of(new CareerAiRequest.Result(List.of(), "short-sessions")));
        generate().andExpect(status().isOk()).andExpect(jsonPath("$.data.roadmap.source").value("rules"))
            .andExpect(jsonPath("$.data.roadmap.sessionMinutes").value(20));
        mvc.perform(patch("/api/v1/privacy").with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"accountEmail":"%s","monitoring":false,"paused":true,"excludedDomains":[],"shareWithAi":true,"revision":0}
                    """.formatted(email)))
            .andExpect(status().isOk());
        generate().andExpect(status().isOk()).andExpect(jsonPath("$.data.roadmap.sessionMinutes").value(15));
        mvc.perform(patch("/api/v1/roadmap/concepts/software-programming/progress").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"" + email + "\",\"status\":\"completed\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.roadmap.lessons[0].status").value("completed"));
        generate().andExpect(status().isOk()).andExpect(jsonPath("$.data.roadmap.lessons[0].status").value("completed"));
        mvc.perform(get("/api/v1/roadmap").with(user(email)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.roadmap.lessons[0].status").value("completed"));

        mvc.perform(patch("/api/v1/roadmap/concepts/software-programming/progress").with(user(other)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"" + email + "\",\"status\":\"not_started\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/roadmap").with(user(other)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.roadmap").doesNotExist());
        var persisted = jdbc.queryForObject("""
            SELECT guidance_state FROM career_guidance JOIN user_account ON user_id = user_account.id WHERE email = ?
            """, String.class, email);
        assertThat(persisted).contains("completed", "software", "questionnaire");
    }

    @Test
    void attachesAConceptToAnExistingStudyBlock() throws Exception {
        accounts.create(email, "Learner", "fixture-hash", "genZ");
        String plan = """
            {"accountEmail":"%s","value":{"settings":{"wake":"07:00","sleep":"22:30","learning":20,
            "recreation":20,"commute":0,"preferred":"afternoon","commitments":[]},"week":[
            [{"kind":"learning","category":"golden","label":"Golden Study Block","start":"16:00","end":"16:20"}],
            [],[],[],[],[],[]]}}
            """.formatted(email);
        mvc.perform(put("/api/v1/auth/workspace/timetable").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(plan)).andExpect(status().isOk());
        String scheduled = plan.replace("\"end\":\"16:20\"", """
            "end":"16:20","learningConcept":{"id":"software-programming","title":"Programming fundamentals"}
            """.strip());
        mvc.perform(put("/api/v1/auth/workspace/timetable").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(scheduled)).andExpect(status().isOk());
        var saved = accounts.find(email).orElseThrow().workspace().path("timetable").path("week");
        assertThat(saved.path(0).path(0).path("learningConcept").path("id").asString()).isEqualTo("software-programming");
    }

    private org.springframework.test.web.servlet.ResultActions select(boolean confirmed) throws Exception {
        return mvc.perform(post("/api/v1/career/select").with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"accountEmail\":\"" + email + "\",\"careerId\":\"software\",\"confirmed\":" + confirmed + "}"));
    }

    private org.springframework.test.web.servlet.ResultActions generate() throws Exception {
        return mvc.perform(post("/api/v1/roadmap/generate").with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"accountEmail\":\"" + email + "\",\"careerId\":\"software\",\"useGemini\":true}"));
    }

    private String questionnaire(boolean useGemini) {
        return """
            {"accountEmail":"%s","useGemini":%s,"questionnaire":{"education":"school","subjects":["computing"],
            "interests":["technology"],"skills":["Programming"],"aspiration":"software","weeklyMinutes":60,"method":"practice"}}
            """.formatted(email, useGemini);
    }
}
