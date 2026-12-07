package com.mindfulstep.backend.account;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "debug=false")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PasswordRecoveryControllerTest {
    private static final String FORGOT = "/api/v1/auth/forgot-password";
    private static final String RESET = "/api/v1/auth/reset-password";
    private static final String EMAIL = "{\"email\":\"Avery@Example.test\"}";
    private static final String TOKEN = "a".repeat(43);
    private static final String PASSWORD = "correct horse solar panel";

    @Autowired MockMvc mvc;
    @MockitoBean PasswordRecoveryService service;

    @Test
    void bothRecoveryWritesRequireCsrf() throws Exception {
        mvc.perform(post(FORGOT).contentType(MediaType.APPLICATION_JSON).content(EMAIL))
            .andExpect(status().isForbidden());
        mvc.perform(post(RESET).contentType(MediaType.APPLICATION_JSON).content(resetBody(TOKEN, PASSWORD)))
            .andExpect(status().isForbidden());
    }

    @Test
    void usesTheSameAcceptanceMessageForAnyWellFormedAddress() throws Exception {
        when(service.canSend()).thenReturn(true);
        for (String body : new String[]{EMAIL, "{\"email\":\"unknown@example.test\"}"}) {
            mvc.perform(post(FORGOT).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isAccepted())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.message").value("If an account matches that email, a password reset link will be sent."));
        }
        verify(service).request(eq("avery@example.test"), anyString());
        verify(service).request(eq("unknown@example.test"), anyString());
    }

    @Test
    void reportsUnavailableMailWithoutLookingUpTheAccount() throws Exception {
        mvc.perform(post(FORGOT).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(EMAIL))
            .andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.errorCode").value("RECOVERY_UNAVAILABLE"));
    }

    @Test
    void validatesPasswordsAndReportsUnusableLinksAndRateLimits() throws Exception {
        when(service.reset(eq(TOKEN), eq(PASSWORD), anyString()))
            .thenReturn(PasswordRecoveryService.ResetResult.INVALID_LINK, PasswordRecoveryService.ResetResult.LIMITED,
                PasswordRecoveryService.ResetResult.CHANGED);

        mvc.perform(post(RESET).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(resetBody(TOKEN, "short")))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value("VALIDATION_FAILED"));
        mvc.perform(post(RESET).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(resetBody(TOKEN, "界".repeat(25))))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value("INVALID_PASSWORD"));
        mvc.perform(post(RESET).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(resetBody(TOKEN, PASSWORD)))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value("RESET_LINK_INVALID"));
        mvc.perform(post(RESET).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(resetBody(TOKEN, PASSWORD)))
            .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.errorCode").value("RESET_RATE_LIMITED"));
        mvc.perform(post(RESET).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(resetBody(TOKEN, PASSWORD)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.success").value(true));
    }

    private static String resetBody(String token, String password) {
        return """
            {"token":"%s","password":"%s"}
            """.formatted(token, password);
    }
}
