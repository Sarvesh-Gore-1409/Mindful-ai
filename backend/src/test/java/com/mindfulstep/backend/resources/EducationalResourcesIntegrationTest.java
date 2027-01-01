package com.mindfulstep.backend.resources;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.resources.ResourceModels.Video;
import java.util.List;
import java.util.Map;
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
import tools.jackson.databind.ObjectMapper;

@Tag("integration")
@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "integration"})
class EducationalResourcesIntegrationTest {
    private static final String ROOT = "/api/v1/resources";
    private final String email = UUID.randomUUID() + "@example.test";
    private final String other = UUID.randomUUID() + "@example.test";

    @Autowired AccountStore accounts;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean YouTubeCatalog youtube;

    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM user_account WHERE email IN (?, ?)", email, other);
    }

    @Test
    void filtersRecommendationsAndFallsBackToRelevantVerifiedCourses() throws Exception {
        accounts.create(email, "Learner", "fixture-hash", "genX");
        when(youtube.search(any())).thenReturn(new YouTubeCatalog.Result("youtube", List.of(
            video("longVideo01", 1000, "hi"),
            video("wrongLang01", 200, "en"),
            video("testVideo01", 300, "hi"),
            video("testVideo02", 420, "hi"),
            video("testVideo03", 480, null)
        )));
        mvc.perform(get(ROOT + "/videos")).andExpect(status().isUnauthorized());
        mvc.perform(get(ROOT + "/videos").with(user(email)).param("conceptId", "data-statistics")
                .param("language", "hi").param("minutes", "20").param("objective", "practice"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.practiceMinutes").value(6))
            .andExpect(jsonPath("$.data.videos.length()").value(2))
            .andExpect(jsonPath("$.data.videos[0].id").value("testVideo01"))
            .andExpect(jsonPath("$.data.videos[0].durationSeconds").value(300))
            .andExpect(jsonPath("$.data.videos[1].id").value("testVideo02"));
        when(youtube.search(any())).thenReturn(new YouTubeCatalog.Result("unavailable", List.of()));
        mvc.perform(get(ROOT + "/videos").with(user(email)).param("conceptId", "data-statistics"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.source").value("unavailable"))
            .andExpect(jsonPath("$.data.videos").isEmpty())
            .andExpect(jsonPath("$.data.fallbackCourses[0].provider").value("MIT OpenCourseWare"));
        mvc.perform(get(ROOT + "/courses").with(user(email)).param("careerId", "data"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.courses[1].provider").value("Khan Academy"));
    }

    @Test
    void savesAndAttachesOnlyConfirmedResourcesUnderTheActiveAccount() throws Exception {
        accounts.create(email, "Learner", "fixture-hash", "genZ");
        accounts.create(other, "Other learner", "fixture-hash", "millennial");
        for (String path : List.of("/api/v1/timetable", ROOT + "/saved")) {
            mvc.perform(options(path).header("Origin", "http://localhost:5173")
                    .header("Access-Control-Request-Method", "GET").header("Access-Control-Request-Headers", "X-Request-ID"))
                .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Credentials", "true"));
        }
        var video = video("testVideo01", 300, "en");
        when(youtube.lookup(any())).thenReturn(Map.of(video.id(), video));
        String selection = "{\"accountEmail\":\"" + email + "\",\"kind\":\"video\",\"resourceId\":\"" + video.id() + "\"}";
        mvc.perform(post(ROOT + "/save").with(user(email)).contentType(MediaType.APPLICATION_JSON)
            .content(selection)).andExpect(status().isForbidden());
        var response = mvc.perform(post(ROOT + "/save").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(selection))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].title").value("Fixture title")).andReturn().getResponse();
        String id = json.readTree(response.getContentAsString()).path("data").path(0).path("id").asString();
        mvc.perform(post(ROOT + "/save").with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(selection)).andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(1));
        mvc.perform(get(ROOT + "/saved").with(user(other))).andExpect(status().isOk()).andExpect(jsonPath("$.data").isEmpty());
        mvc.perform(delete(ROOT + "/saved/" + id).with(user(other)).with(csrf())).andExpect(status().isNotFound());
        mvc.perform(patch(ROOT + "/saved/" + id + "/completion").with(user(email)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"accountEmail\":\"" + email + "\",\"completed\":true}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].completedAt").exists());
        mvc.perform(get("/api/v1/roadmap").with(user(email))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.roadmap").doesNotExist());

        var timetable = json.readTree("""
            {"settings":{"wake":"07:00","sleep":"22:30","learning":20,"recreation":20,"commute":0,
             "preferred":"afternoon","commitments":[]},"week":[
             [{"kind":"learning","category":"golden","label":"Golden Study Block","start":"16:00","end":"16:20"}],
             [],[],[],[],[],[]]}
            """);
        accounts.save(email, "timetable", timetable);
        String attach = """
            {"accountEmail":"%s","kind":"video","resourceId":"%s","conceptId":"software-programming",
             "slotKey":"d0-i0","start":"16:00","end":"16:20","confirmed":true}
            """.formatted(email, video.id());
        mvc.perform(post(ROOT + "/attach").with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(attach.replace("true", "false"))).andExpect(status().isBadRequest());
        mvc.perform(post(ROOT + "/attach").with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(attach)).andExpect(status().isOk()).andExpect(jsonPath("$.data.week[0][0].resource.url").value(video.url()));
        var saved = accounts.find(email).orElseThrow().workspace().path("timetable").path("week").path(0).path(0);
        assertThat(saved.path("resource").path("url").asString()).isEqualTo(video.url());
        assertThat(jdbc.queryForObject("""
            SELECT t.resource_url FROM timetable_activity t JOIN user_account a ON a.id = t.user_id
            WHERE a.email = ? AND t.entry_key LIKE 'slot:%'
            """, String.class, email)).isEqualTo(video.url());
        mvc.perform(delete(ROOT + "/saved/" + id).with(user(email)).with(csrf()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data").isEmpty());
    }

    private static Video video(String id, int seconds, String language) {
        return new Video(id, "Fixture title", "Fixture channel", seconds,
            "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg", YouTubeCatalog.url(id), language, null);
    }
}
