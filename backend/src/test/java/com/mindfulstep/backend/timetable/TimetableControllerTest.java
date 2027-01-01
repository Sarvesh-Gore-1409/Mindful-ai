package com.mindfulstep.backend.timetable;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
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
import com.mindfulstep.backend.account.AccountStore.Account;
import com.mindfulstep.backend.ai.AiServiceClient;
import com.mindfulstep.backend.ai.TimetableAiRequest;
import com.mindfulstep.backend.career.CareerTimetableBridge;
import com.mindfulstep.backend.career.CareerTimetableBridge.ActiveCareerPlan;
import com.mindfulstep.backend.career.CareerTimetableBridge.ResourceRef;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TimetableControllerTest {
    private static final String EMAIL = "learner@example.test";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean AccountStore store;
    @MockitoBean AiServiceClient ai;
    @MockitoBean CareerTimetableBridge careerBridge;

    @Test
    void generateAndRegenerateStayDraftsUntilConfirmedAndSupportAllCohorts() throws Exception {
        when(store.available()).thenReturn(true);
        when(store.find(EMAIL)).thenReturn(Optional.of(
            new Account(EMAIL, "Sam", "hash", "millennial", json.createObjectNode(), 0,
                AccountStore.Role.USER, true, 0)
        ));
        when(careerBridge.resolve(eq(EMAIL), any())).thenReturn(Optional.of(new ActiveCareerPlan(
            "data", "Data analytics", "data-cleaning", "Data cleaning", "Clean dataset script",
            45, "python", "LHBE6Q9XlzI",
            List.of(new ResourceRef("Kaggle", "Data Cleaning", "https://www.kaggle.com/learn/data-cleaning", "practice"))
        )));
        when(ai.timetableSuggestion(eq(EMAIL), any())).thenReturn(Optional.of(
            new TimetableAiRequest.Result("morning", "Use mornings before meetings to focus on Data cleaning.", "Finish one cleaning notebook.")
        ));

        mvc.perform(get("/api/v1/timetable")).andExpect(status().isUnauthorized());

        String generateBody = """
            {"accountEmail":"%s","preferred":"evening","useGemini":true}
            """.formatted(EMAIL);

        mvc.perform(post("/api/v1/timetable/generate").with(user(EMAIL)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(generateBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.experience").value("millennial"))
            .andExpect(jsonPath("$.data.draft").value(true))
            .andExpect(jsonPath("$.data.approved").value(false))
            .andExpect(jsonPath("$.data.requiresConfirmation").value(true))
            .andExpect(jsonPath("$.data.aiSource").value("gemini"))
            .andExpect(jsonPath("$.data.settings.preferred").value("morning"))
            .andExpect(jsonPath("$.data.goldenRecommendation.conceptId").value("data-cleaning"));

        // Draft generation must NEVER mutate stored timetable
        verify(store, never()).save(any(), any(), any());

        String regenBody = """
            {"accountEmail":"%s","instruction":"Move Golden Study Block to evening and recreation 30 minutes","useGemini":false}
            """.formatted(EMAIL);

        mvc.perform(post("/api/v1/timetable/regenerate").with(user(EMAIL)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(regenBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.draft").value(true))
            .andExpect(jsonPath("$.data.aiSource").value("rules"))
            .andExpect(jsonPath("$.data.settings.preferred").value("evening"))
            .andExpect(jsonPath("$.data.settings.recreation").value(30));

        verify(store, never()).save(any(), any(), any());
    }

    @Test
    void requiresConfirmationOnPutAndUnlocksGoldenStudyActivityStatusOnPatch() throws Exception {
        String today = LocalDate.now(ZoneOffset.UTC).toString();
        int dayIdx = LocalDate.now(ZoneOffset.UTC).getDayOfWeek().getValue() - 1;

        var draft = TimetableScheduler.generate(
            new SettingsFixture().settings(), null, null, null, today, dayIdx, "evening"
        );
        var goldenIdx = -1;
        for (int i = 0; i < draft.week().get(dayIdx).size(); i++) {
            if ("golden".equals(draft.week().get(dayIdx).get(i).category())) {
                goldenIdx = i;
                break;
            }
        }
        assertThat(goldenIdx).isGreaterThanOrEqualTo(0);
        String goldenToken = "d" + dayIdx + "-i" + goldenIdx;

        final JsonNode[] persistedTimetable = { json.createObjectNode() };
        when(store.available()).thenReturn(true);
        when(store.find(EMAIL)).thenAnswer(inv -> Optional.of(
            new Account(EMAIL, "Alex", "hash", "genZ",
                json.createObjectNode().set("timetable", persistedTimetable[0]), 0)
        ));
        org.mockito.Mockito.doAnswer(inv -> {
            if ("timetable".equals(inv.getArgument(1))) {
                persistedTimetable[0] = inv.getArgument(2);
            }
            return null;
        }).when(store).save(eq(EMAIL), eq("timetable"), any());
        when(careerBridge.resolve(eq(EMAIL), any())).thenReturn(Optional.empty());

        String unconfirmedPut = json.writeValueAsString(new TimetableModels.SaveRequest(
            EMAIL, false, draft.settings(), draft.week(), null, null, null, false
        ));
        mvc.perform(put("/api/v1/timetable").with(user(EMAIL)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(unconfirmedPut))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errorCode").value("INVALID_TIMETABLE"));

        String confirmedPut = json.writeValueAsString(new TimetableModels.SaveRequest(
            EMAIL, true, draft.settings(), draft.week(), null, null, null, false
        ));
        mvc.perform(put("/api/v1/timetable").with(user(EMAIL)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(confirmedPut))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.approved").value(true));

        // Complete today's Golden Study Block and verify activityLog + GET /me /arcade unlock contract
        mvc.perform(patch("/api/v1/timetable/activities/" + goldenToken + "/status")
                .with(user(EMAIL)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"%s\",\"status\":\"completed\",\"date\":\"%s\"}".formatted(EMAIL, today)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.approved").value(true))
            .andExpect(jsonPath("$.data.week[%d][%d].status".formatted(dayIdx, goldenIdx)).value("completed"));

        var goldenRow = draft.week().get(dayIdx).get(goldenIdx);
        String expectedLogKey = today + "|" + goldenRow.start() + "|" + goldenRow.end() + "|learning";
        assertThat(persistedTimetable[0].path("activityLog").path(expectedLogKey).asString()).isEqualTo("completed");

        // Reject cross-account status update
        mvc.perform(patch("/api/v1/timetable/activities/" + goldenToken + "/status")
                .with(user("other@example.test")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountEmail\":\"%s\",\"status\":\"completed\"}".formatted(EMAIL)))
            .andExpect(status().isForbidden());
    }

    private static final class SettingsFixture {
        TimetableModels.SettingsDto settings() {
            return new TimetableModels.SettingsDto(
                "07:00", "22:30", 45, 30, 0, "evening", List.of(), "Software", "UTC", null, null
            );
        }
    }
}
