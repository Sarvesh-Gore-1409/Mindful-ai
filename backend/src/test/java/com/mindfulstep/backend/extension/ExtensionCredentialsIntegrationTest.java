package com.mindfulstep.backend.extension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.mindfulstep.backend.account.AccountStore;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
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
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

@Tag("integration")
@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "integration"})
class ExtensionCredentialsIntegrationTest {
    private final String email = UUID.randomUUID() + "@example.test";
    private final String verifier = "A".repeat(43);

    @Autowired AccountStore accounts;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM user_account WHERE email = ?", email);
    }

    @Test
    void pairsUsingCsrfAndVerifierThenRejectsReplayAndRevokedCredentials() throws Exception {
        accounts.create(email, "Extension test", "synthetic-hash", "genZ");
        var approval = pairInput();
        mvc.perform(post("/api/v1/auth/extension/pair").with(user(email)).contentType(MediaType.APPLICATION_JSON)
            .content(approval)).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/auth/extension/pair").with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content(approval)).andExpect(status().isUnauthorized());

        String code = issue(approval);
        mvc.perform(post("/api/v1/extension/exchange").contentType(MediaType.APPLICATION_JSON)
            .content(exchangeInput(code, "B".repeat(43)))).andExpect(status().isUnauthorized());
        String token = exchange(code);
        mvc.perform(post("/api/v1/extension/exchange").contentType(MediaType.APPLICATION_JSON)
            .content(exchangeInput(code, verifier))).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/extension/session").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.scope").value("activity:sync"))
            .andExpect(header().string("Cache-Control", "no-store"));
        mvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
        String digest = jdbc.queryForObject("""
            SELECT e.token_hash FROM extension_credential e JOIN user_account a ON a.id=e.user_id WHERE a.email=?
            """, String.class, email);
        assertThat(digest).hasSize(64).isNotEqualTo(token);

        mvc.perform(delete("/api/v1/extension/session").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/extension/session").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsExpiredCodesAndInvalidatesCredentialsAfterPasswordReset() throws Exception {
        accounts.create(email, "Extension test", "synthetic-hash", "freely");
        String code = issue(pairInput());
        jdbc.update("""
            UPDATE extension_pairing p JOIN user_account a ON a.id=p.user_id
            SET p.expires_at = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE a.email=?
            """, email);
        mvc.perform(post("/api/v1/extension/exchange").contentType(MediaType.APPLICATION_JSON)
            .content(exchangeInput(code, verifier))).andExpect(status().isUnauthorized());
        String token = exchange(issue(pairInput()));
        jdbc.update("UPDATE user_account SET auth_version=auth_version+1 WHERE email=?", email);
        mvc.perform(get("/api/v1/extension/session").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    private String pairInput() throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
        String challenge = Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        return "{\"challenge\":\"" + challenge + "\",\"accountEmail\":\"" + email + "\"}";
    }

    private String issue(String body) throws Exception {
        var response = mvc.perform(post("/api/v1/auth/extension/pair").with(user(email)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk()).andReturn().getResponse();
        return json.readTree(response.getContentAsString()).path("data").path("code").asString();
    }

    private String exchange(String code) throws Exception {
        var response = mvc.perform(post("/api/v1/extension/exchange").contentType(MediaType.APPLICATION_JSON)
            .content(exchangeInput(code, verifier))).andExpect(status().isOk()).andReturn().getResponse();
        return json.readTree(response.getContentAsString()).path("data").path("token").asString();
    }

    private static String exchangeInput(String code, String verifier) {
        return "{\"code\":\"" + code + "\",\"verifier\":\"" + verifier + "\"}";
    }
}
