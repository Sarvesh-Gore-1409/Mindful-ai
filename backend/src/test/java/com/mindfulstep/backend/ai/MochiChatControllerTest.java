package com.mindfulstep.backend.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.activity.ProgressAnalyticsService;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MochiChatControllerTest {
    private static final String PATH = "/api/v1/ai/chat";
    private static final String EMAIL = "avery@example.test";
    private static final String THREAD = "1f9dc2ab-3cd4-4230-8828-0b42fa502958";
    private static final String INPUT = """
        {"accountEmail":"avery@example.test","conversationId":"1f9dc2ab-3cd4-4230-8828-0b42fa502958",
         "message":"How can I make more time to study?"}
        """;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean AccountStore store;
    @MockitoBean AiServiceClient ai;
    @MockitoBean ProgressAnalyticsService analytics;

    @Test
    void requiresSessionAndCsrfAndRejectsCrossAccountHistory() throws Exception {
        mvc.perform(post(PATH).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(INPUT))
            .andExpect(status().isUnauthorized());
        mvc.perform(post(PATH).with(user(EMAIL)).contentType(MediaType.APPLICATION_JSON).content(INPUT))
            .andExpect(status().isForbidden());

        when(store.find("other@example.test")).thenReturn(Optional.of(
            new AccountStore.Account("other@example.test", "Other", "hash", "genZ", json.createObjectNode(), 0)));
        mvc.perform(post(PATH).with(user("other@example.test")).with(csrf())
                    .contentType(MediaType.APPLICATION_JSON).content(INPUT))
            .andExpect(status().isForbidden());
        mvc.perform(post(PATH).with(user("other@example.test")).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                    .content(INPUT.replace(EMAIL, "other@example.test")))
            .andExpect(status().isNotFound());
        verifyNoInteractions(ai);
    }

    @Test
    void filtersPastedPrivateFieldsBeforeCallingFastApi() {
        for (String field : List.of("\"password\": \"marker\"", "DB_PASSWORD=marker", "SMTP_PASSWORD=marker",
                "GEMINI_API_KEY=marker", "refresh_token=marker", "Authorization: Basic marker")) {
            assertThat(MochiChatContext.safe("Explain password security\n" + field, 400))
                .contains("Explain password security", "[credential removed]").doesNotContain("marker");
        }
        assertThat(MochiChatContext.safe("{\"browser_history\":[\"marker\"]}", 400))
            .isEqualTo("[browsing history removed]");
    }

    @Test
    void loadsOnlyOwnedHistoryAndAllowsSafeProfileContext() throws Exception {
        var workspace = json.readTree("""
            {"profile":{"target":"Java developer","interests":["coding"],"genZJourney":{"concepts":{"one":{"stage":"completed"}}}},
             "browsing":{"rawHistory":"history-marker"},
             "mochi":{"threads":[{"id":"%s","messages":[
                 {"role":"user","text":"password: private-context"},
                 {"role":"mochi","text":"We discussed evening study."}]}]}}
            """.formatted(THREAD));
        when(store.find(EMAIL)).thenReturn(Optional.of(new AccountStore.Account(EMAIL, "Avery Example",
            "private-hash", "genZ", workspace, 0, AccountStore.Role.USER, true, 0)));
        when(ai.chat(any())).thenAnswer(call -> {
            MochiChatRequest input = call.getArgument(0);
            assertThat(input.profile().preferredName()).isEqualTo("Avery");
            assertThat(input.profile().careerGoal()).isEqualTo("Java developer");
            assertThat(input.profile().completedMilestones()).isEqualTo(1);
            assertThat(input.history()).containsExactly(new MochiChatRequest.Turn("user", "[credential removed]"),
                new MochiChatRequest.Turn("mochi", "We discussed evening study."));
            assertThat(json.writeValueAsString(input)).doesNotContain("history-marker", "private-hash", EMAIL, "private-context");
            return new AiServiceResponse.Chat(UUID.randomUUID(), "Try a 20-minute block.", "timetable",
                List.of("draft-timetable"), "encouraging", Instant.now(), new AiServiceResponse.Usage(35, 12, 47));
        });
        mvc.perform(post(PATH).with(user(EMAIL)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(INPUT))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.text").value("Try a 20-minute block."))
            .andExpect(jsonPath("$.data.actions[0]").value("draft-timetable"))
            .andExpect(jsonPath("$.data.usage.totalTokens").value(47));
        verify(store, never()).save(any(), any(), any());
    }

    @Test
    void boundsRequestsPerAccount() throws Exception {
        String email = "quota@example.test";
        when(store.find(email)).thenReturn(Optional.of(new AccountStore.Account(email, "Avery",
            "hash", "genZ", json.createObjectNode(), 0)));
        when(ai.chat(any())).thenThrow(new AiServiceException(AiServiceException.Failure.QUOTA));
        for (int i = 0; i < 13; i++) {
            mvc.perform(post(PATH).with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"accountEmail\":\"quota@example.test\",\"message\":\"Help me focus\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.errorCode").value(i < 12 ? "AI_CHAT_QUOTA" : "AI_CHAT_RATE_LIMITED"));
        }
        verify(ai, times(12)).chat(any());
    }

    @Test
    void progressContextRequiresApprovalAndOmitsMissingBrowserMeasurements() throws Exception {
        String email = "progress@example.test";
        var zone = ZoneId.of("Asia/Kolkata");
        var workspace = json.readTree("""
            {"routine":{"timeZone":"Asia/Kolkata"},"browsing":{"rawHistory":"must-not-share.example"}}
            """);
        when(store.find(email)).thenReturn(Optional.of(new AccountStore.Account(email, "Avery",
            "hash", "genZ", workspace, 0)));
        when(analytics.progressForMochi(email, zone)).thenReturn(Optional.of(new ProgressAnalyticsService.Summary(
            45, 30, 3, 4, 1, 4, 68, null, null)));
        when(ai.chat(any())).thenReturn(new AiServiceResponse.Chat(UUID.randomUUID(), "Try a similar focus block.",
            "progress", List.of("plan-focus"), "encouraging", Instant.now(), null));

        String prompt = """
            {"accountEmail":"progress@example.test","message":"Show my progress."}
            """;
        mvc.perform(post(PATH).with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(prompt))
            .andExpect(status().isOk());
        verifyNoInteractions(analytics);
        verify(ai).chat(argThat(request -> request.profile() == null && request.history().isEmpty()));

        mvc.perform(post(PATH).with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(prompt.replace("}", ",\"shareProgress\":true}")))
            .andExpect(status().isOk());
        verifyNoInteractions(analytics);
        when(store.find(email)).thenReturn(Optional.of(new AccountStore.Account(email, "Avery",
            "hash", "genZ", workspace, 0, AccountStore.Role.USER, true, 0)));

        mvc.perform(post(PATH).with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(prompt.replace("}", ",\"shareProgress\":true}")))
            .andExpect(status().isOk());
        verify(analytics).progressForMochi(email, zone);
        verify(ai).chat(argThat(request -> request.profile() != null && request.profile().progress() != null
            && request.profile().progress().focusMinutes() == 45 && request.profile().progress().roadmapTotal() == 4
            && request.profile().progress().recreationalMinutes() == null && request.profile().browserActivity() == null));
    }
}
