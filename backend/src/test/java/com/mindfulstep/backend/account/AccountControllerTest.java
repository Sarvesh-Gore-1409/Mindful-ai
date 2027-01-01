package com.mindfulstep.backend.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccountControllerTest {
    private static final String BASE = "/api/v1/auth";
    private static final String ORIGIN = "http://localhost:5173";
    private static final String EMAIL = "avery@example.test";
    private static final String PASSWORD = "one long phrase for this test";
    private static final String REGISTRATION = """
        {"name":"Avery","email":"Avery@example.test","password":"%s","experience":"genX","adult":true,"terms":true}
        """.formatted(PASSWORD);

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean AccountStore store;

    @Test
    void registrationAndLogoutUseTheSpaCsrfTokenAndRotateTheSession() throws Exception {
        when(store.available()).thenReturn(true);
        when(store.create(eq(EMAIL), eq("Avery"), anyString(), eq("genX"))).thenAnswer(invocation -> {
            String hash = invocation.getArgument(2);
            assertThat(hash).isNotEqualTo(PASSWORD);
            assertThat(new BCryptPasswordEncoder().matches(PASSWORD, hash)).isTrue();
            return new AccountStore.Account(EMAIL, "Avery", hash, "genX", json.createObjectNode(), 0);
        });
        when(store.find(EMAIL)).thenReturn(Optional.of(new AccountStore.Account(EMAIL, "Avery", "hash", "genX", json.createObjectNode(), 0)));

        mvc.perform(get(BASE + "/status").header("Origin", ORIGIN)).andExpect(status().isOk())
            .andExpect(header().string("Access-Control-Allow-Credentials", "true"))
            .andExpect(jsonPath("$.data.available").value(true));
        mvc.perform(get(BASE + "/me")).andExpect(status().isUnauthorized());
        mvc.perform(post(BASE + "/register").contentType(MediaType.APPLICATION_JSON).content(REGISTRATION))
            .andExpect(status().isForbidden());

        var first = mvc.perform(get(BASE + "/csrf")).andExpect(status().isOk()).andReturn();
        var session = (MockHttpSession) first.getRequest().getSession(false);
        var initialId = session.getId();
        String token = json.readTree(first.getResponse().getContentAsString()).at("/data/token").asString();
        mvc.perform(post(BASE + "/register").session(session).header("X-CSRF-TOKEN", token)
                .contentType(MediaType.APPLICATION_JSON).content(REGISTRATION))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.email").value(EMAIL))
            .andExpect(jsonPath("$.data.experience").value("genX"))
            .andExpect(jsonPath("$.data.passwordHash").doesNotExist());
        assertThat(session.getId()).isNotEqualTo(initialId);

        mvc.perform(get(BASE + "/me").session(session)).andExpect(status().isOk());
        mvc.perform(put(BASE + "/workspace/games").session(session).header("X-CSRF-TOKEN", token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"value\":{\"Logic Master\":{\"played\":1,\"best\":90}}}"))
            .andExpect(status().isForbidden());
        String newToken = json.readTree(mvc.perform(get(BASE + "/csrf").session(session))
            .andReturn().getResponse().getContentAsString()).at("/data/token").asString();
        mvc.perform(put(BASE + "/workspace/games").session(session).header("X-CSRF-TOKEN", newToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"value\":{\"Logic Master\":{\"played\":1,\"best\":90}}}"))
            .andExpect(status().isOk());
        verify(store).save(EMAIL, "games", json.readTree("{\"Logic Master\":{\"played\":1,\"best\":90}}"));
        mvc.perform(put(BASE + "/workspace/games").session(session).header("X-CSRF-TOKEN", newToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"accountEmail\":\"other@example.test\",\"value\":{}}"))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.errorCode").value("WORKSPACE_SESSION_MISMATCH"));
        mvc.perform(post(BASE + "/logout").session(session).header("X-CSRF-TOKEN", newToken))
            .andExpect(status().isOk());
        assertThat(session.isInvalid()).isTrue();
        mvc.perform(get(BASE + "/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void validatesConsentAndDistinguishesDuplicatesFromInvalidCredentials() throws Exception {
        when(store.create(eq(EMAIL), eq("Avery"), anyString(), eq("genX"))).thenThrow(new DuplicateKeyException("test"));
        mvc.perform(post(BASE + "/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(REGISTRATION.replace("\"adult\":true", "\"adult\":false")))
            .andExpect(status().isBadRequest());
        mvc.perform(post(BASE + "/register").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(REGISTRATION))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.errorCode").value("EMAIL_IN_USE"));
        mvc.perform(post(BASE + "/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"avery@example.test\",\"password\":\"unrecognized password\"}"))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.errorCode").value("INVALID_CREDENTIALS"));
    }

    @Test
    void signsInByUniqueNameWithinTheCohortAndStillAcceptsEmail() throws Exception {
        var account = new AccountStore.Account(EMAIL, "Avery", new BCryptPasswordEncoder().encode(PASSWORD),
            "genX", json.createObjectNode(), 0);
        when(store.findUniqueName("Avery", "genX")).thenReturn(Optional.of(account));
        when(store.find(EMAIL)).thenReturn(Optional.of(account));

        String byName = """
            {"name":" Avery ","experience":"genX","password":"%s"}
            """.formatted(PASSWORD);
        mvc.perform(post(BASE + "/login").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(byName))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.name").value("Avery"));
        mvc.perform(post(BASE + "/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(byName.replace("genX", "freely")))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.errorCode").value("INVALID_CREDENTIALS"));
        mvc.perform(post(BASE + "/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(byName.replace("genX", "invalid")))
            .andExpect(status().isBadRequest());
        mvc.perform(post(BASE + "/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"Avery@example.test","password":"%s"}
                    """.formatted(PASSWORD)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.experience").value("genX"));
    }

    @Test
    void onlyAllowedOriginsCanMakeCredentialedAccountRequests() throws Exception {
        mvc.perform(options(BASE + "/login").header("Origin", ORIGIN)
                .header("Access-Control-Request-Method", "POST")
                .header("Access-Control-Request-Headers", "content-type,x-csrf-token"))
            .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin", ORIGIN))
            .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
        mvc.perform(options(BASE + "/login").header("Origin", "https://untrusted.example")
                .header("Access-Control-Request-Method", "POST"))
            .andExpect(status().isForbidden());
    }
}
