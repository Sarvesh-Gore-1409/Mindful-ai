package com.mindfulstep.backend.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.ai.AiServiceClient;
import com.mindfulstep.backend.ai.AiServiceResponse;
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
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@Tag("integration")
@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "integration"})
class AdminIntegrationTest {
    private static final String OVERVIEW = "/api/v1/admin/overview";
    private static final String PASSWORD = "Example Administrator Password 42!";
    private final String adminEmail = UUID.randomUUID() + "@example.test";
    private final String userEmail = UUID.randomUUID() + "@example.test";
    private final String otherAdminEmail = UUID.randomUUID() + "@example.test";
    private long adminId;
    private long userId;
    private long otherAdminId;

    @Autowired AccountStore accounts;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired PasswordEncoder passwords;
    @MockitoBean AiServiceClient ai;

    @BeforeEach
    void setUp() {
        String hash = passwords.encode(PASSWORD);
        accounts.create(adminEmail, "Administrator", hash, "genX");
        accounts.create(userEmail, "Regular account", hash, "genZ");
        accounts.create(otherAdminEmail, "Another administrator", hash, "freely");
        adminId = id(adminEmail);
        userId = id(userEmail);
        otherAdminId = id(otherAdminEmail);
        jdbc.update("""
            UPDATE user_account SET account_role = 'ADMIN', auth_version = auth_version + 1
            WHERE id IN (?, ?) AND is_active = 1 AND account_role = 'USER'
            """, adminId, otherAdminId);
        when(ai.status()).thenReturn(new AiServiceResponse.Status("MindfulStep", "ai-service", "UP", "test"));
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM admin_action_audit WHERE actor_user_id = ?", adminId);
        jdbc.update("DELETE FROM user_account WHERE email IN (?, ?, ?)", adminEmail, userEmail, otherAdminEmail);
    }

    @Test
    void overviewRequiresAdminAndReturnsOnlyAggregateActivity() throws Exception {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        jdbc.update("""
            INSERT INTO browser_activity (user_id, entry_uuid, domain_or_app, category, activity_date, duration_minutes,
                source, started_at, ended_at, active_milliseconds)
            VALUES (?, 'test-browser-data', 'private.example.test', 'productive', ?, 1, 'extension',
                UTC_TIMESTAMP(3) - INTERVAL 1 MINUTE, UTC_TIMESTAMP(3), 60000)
            """, userId, today);
        jdbc.update("""
            INSERT INTO chat_conversation (user_id, thread_uuid, channel, title)
            VALUES (?, 'test-chat', 'genZ', 'Private test conversation')
            """, userId);

        mvc.perform(get(OVERVIEW)).andExpect(status().isUnauthorized());
        mvc.perform(get(OVERVIEW).session(session(userEmail))).andExpect(status().isForbidden());
        var adminSession = session(adminEmail);
        var allowed = mvc.perform(get(OVERVIEW).session(adminSession)).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.services.database").value("UP"))
            .andExpect(jsonPath("$.data.services.ai").value("UP"))
            .andExpect(jsonPath("$.data.usage.reportedBrowserMs").value(60000))
            .andExpect(jsonPath("$.data.members[*].email").isEmpty())
            .andReturn().getResponse();
        assertThat(allowed.getContentAsString()).doesNotContain(userEmail, "private.example.test", "Private test conversation");
        mvc.perform(get(OVERVIEW).param("page", "-1").session(adminSession)).andExpect(status().isBadRequest());
    }

    @Test
    void signingOutRemovesAdminAccessAndWorkspaceCannotGrantRoles() throws Exception {
        var userSession = session(userEmail);
        mvc.perform(put("/api/v1/auth/workspace/profile").session(userSession).with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"value":{"cohort":"student","role":"ADMIN"}}
                """)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/me").session(userSession)).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.role").value("USER"));
        mvc.perform(get(OVERVIEW).session(userSession)).andExpect(status().isForbidden());

        var adminSession = session(adminEmail);
        mvc.perform(get(OVERVIEW).session(adminSession)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/logout").session(adminSession).with(csrf())).andExpect(status().isOk());
        assertThat(adminSession.isInvalid()).isTrue();
        mvc.perform(get(OVERVIEW)).andExpect(status().isUnauthorized());
    }

    @Test
    void mutationsAreAuditedOnceAndRevokeOldSessions() throws Exception {
        var userSession = session(userEmail);
        var adminSession = session(adminEmail);
        mvc.perform(patch("/api/v1/admin/users/{id}/status", userId).session(adminSession)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"accountEmail\":\"%s\",\"active\":false}".formatted(adminEmail)))
            .andExpect(status().isForbidden());
        change(userSession, userEmail, userId, false).andExpect(status().isForbidden());
        change(adminSession, otherAdminEmail, userId, false).andExpect(status().isForbidden());
        change(adminSession, adminEmail, adminId, false).andExpect(status().isForbidden());
        change(adminSession, adminEmail, otherAdminId, false).andExpect(status().isForbidden());

        change(adminSession, adminEmail, userId, false).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.active").value(false));
        change(adminSession, adminEmail, userId, false).andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/me").session(userSession)).andExpect(status().isUnauthorized());
        login(userEmail).andExpect(status().isUnauthorized());
        change(adminSession, adminEmail, userId, true).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.active").value(true));
        login(userEmail).andExpect(status().isOk());
        assertThat(jdbc.queryForList("""
            SELECT action FROM admin_action_audit WHERE actor_user_id = ? AND target_user_id = ? ORDER BY id
            """, String.class, adminId, userId)).containsExactly("DEACTIVATE", "ACTIVATE");
        assertThat(jdbc.queryForObject("SELECT auth_version FROM user_account WHERE id = ?", Long.class, userId))
            .isEqualTo(2L);
    }

    private ResultActions change(MockHttpSession session, String actor, long target, boolean active) throws Exception {
        return mvc.perform(patch("/api/v1/admin/users/{id}/status", target).session(session).with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"accountEmail\":\"%s\",\"active\":%s}".formatted(actor, active)));
    }

    private ResultActions login(String email) throws Exception {
        return mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD)));
    }

    private MockHttpSession session(String email) throws Exception {
        return (MockHttpSession) login(email).andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }

    private long id(String email) {
        return jdbc.queryForObject("SELECT id FROM user_account WHERE email = ?", Long.class, email);
    }
}
