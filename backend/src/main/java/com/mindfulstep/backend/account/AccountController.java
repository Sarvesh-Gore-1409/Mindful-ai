package com.mindfulstep.backend.account;

import com.mindfulstep.backend.account.AccountStore.Account;
import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/v1/auth")
public class AccountController {

    private static final Set<String> EXPERIENCES = Set.of("genZ", "millennial", "genX", "freely");
    private static final Set<String> SECTIONS = Set.of("profile", "timetable", "games", "progress", "browsing",
        "companion", "dailyUsage", "mochi", "routine");
    private static final Set<String> PRIVATE_SECTIONS = Set.of("profile", "browsing", "companion", "dailyUsage", "mochi");
    private final ObjectProvider<AccountStore> stores;
    private final SecurityContextRepository contexts;
    private final CsrfTokenRepository csrfTokens;
    private final PasswordEncoder passwords;
    private final String dummyHash;

    public AccountController(ObjectProvider<AccountStore> stores, SecurityContextRepository contexts,
            CsrfTokenRepository csrfTokens, PasswordEncoder passwords) {
        this.stores = stores;
        this.contexts = contexts;
        this.csrfTokens = csrfTokens;
        this.passwords = passwords;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    @GetMapping("/status")
    public ApiResponse<Availability> status() {
        AccountStore store = stores.getIfAvailable();
        return ApiResponse.success("Account service availability", new Availability(store != null && store.available()));
    }

    @GetMapping("/csrf")
    public ApiResponse<Csrf> csrf(CsrfToken token) {
        return ApiResponse.success("Request token", new Csrf(token.getHeaderName(), token.getToken()));
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody Registration input, HttpServletRequest request,
            HttpServletResponse response) {
        AccountStore store = stores.getIfAvailable();
        if (store == null) return unavailable();
        if (!EXPERIENCES.contains(input.experience()) || passwordBytes(input.password()) > 72) {
            return failure(HttpStatus.BAD_REQUEST, "INVALID_ACCOUNT", "Choose an experience and a password of at most 72 UTF-8 bytes.");
        }
        try {
            Account account = store.create(normalize(input.email()), input.name().strip(),
                passwords.encode(input.password()), input.experience());
            establish(account, request, response);
            return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Account created", view(account)));
        } catch (DuplicateKeyException ex) {
            return failure(HttpStatus.CONFLICT, "EMAIL_IN_USE", "An account already uses this email address.");
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody Login input, HttpServletRequest request,
            HttpServletResponse response) {
        AccountStore store = stores.getIfAvailable();
        if (store == null) return unavailable();
        if ((input.email() == null && (input.name() == null || input.name().isBlank()
                || input.experience() == null || !EXPERIENCES.contains(input.experience())))
                || (input.email() != null && (input.email().isBlank() || input.name() != null))) {
            return failure(HttpStatus.BAD_REQUEST, "INVALID_LOGIN", "Enter a name and experience or an email address.");
        }
        Account account = (input.email() != null
            ? store.find(normalize(input.email()))
            : store.findUniqueName(input.name().strip(), input.experience())).orElse(null);
        boolean verified = passwordBytes(input.password()) <= 72
            && passwords.matches(input.password(), account == null ? dummyHash : account.passwordHash());
        if (!verified || account == null) return failure(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Account details were incorrect.");
        establish(account, request, response);
        return ResponseEntity.ok(ApiResponse.success("Signed in", view(account)));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Principal principal) {
        AccountStore store = stores.getIfAvailable();
        if (store == null) return unavailable();
        return store.find(principal.getName()).map(account ->
            ResponseEntity.ok(ApiResponse.success("Current account", view(account))))
            .<ResponseEntity<?>>map(response -> response)
            .orElseGet(() -> failure(HttpStatus.UNAUTHORIZED, "SIGN_IN_REQUIRED", "Sign in to continue."));
    }

    @PutMapping("/workspace/{section}")
    public ResponseEntity<?> save(@PathVariable String section, @Valid @RequestBody WorkspaceChange change, Principal principal) {
        AccountStore store = stores.getIfAvailable();
        if (store == null) return unavailable();
        if (!SECTIONS.contains(section) || !change.value().isObject() || change.value().toString().length() > 64_000) {
            return failure(HttpStatus.BAD_REQUEST, "INVALID_WORKSPACE", "Choose a supported workspace section with a valid size.");
        }
        if (!AdaptiveWorkspaceRules.accepts(section, change.value())) {
            return failure(HttpStatus.BAD_REQUEST, "INVALID_WORKSPACE", "Check your conversation or daily usage entry.");
        }
        if (change.accountEmail() != null && !principal.getName().equals(change.accountEmail())) {
            return failure(HttpStatus.FORBIDDEN, "WORKSPACE_SESSION_MISMATCH", "The active account changed. Sign in again before saving.");
        }
        Account account = store.find(principal.getName()).orElse(null);
        if (account == null) return failure(HttpStatus.UNAUTHORIZED, "SIGN_IN_REQUIRED", "Sign in to continue.");
        if (Set.of("mochi", "routine").contains(section) && !account.experience().equals("genZ")) {
            return failure(HttpStatus.FORBIDDEN, "EXPERIENCE_REQUIRED", "Mochi planning is available in the Gen Z workspace.");
        }
        if ((section.equals("games") && !GenZWorkspaceRules.games(change.value()))
                || (account.experience().equals("genZ") && !GenZWorkspaceRules.accepts(section, change.value(), account.workspace()))) {
            return failure(HttpStatus.BAD_REQUEST, "INVALID_WORKSPACE", "Check your timetable, game record or profile before saving.");
        }
        try {
            if (PRIVATE_SECTIONS.contains(section)) {
                store.savePrivateWorkspace(account.email(), section, change.value(), change.privacyVersion());
            } else {
                store.save(account.email(), section, change.value());
            }
            return ResponseEntity.ok(ApiResponse.success("Workspace saved", new Saved(section)));
        } catch (OptimisticLockingFailureException conflict) {
            return failure(HttpStatus.CONFLICT, "WORKSPACE_CHANGED", "Mochi history changed in another tab. Review the updated chat and retry.");
        } catch (org.springframework.web.server.ResponseStatusException invalidReward) {
            return ResponseEntity.status(invalidReward.getStatusCode())
                .body(ApiResponse.failure("WORKSPACE_SAVE_REJECTED", invalidReward.getReason(), null));
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request, HttpServletResponse response) {
        new SecurityContextLogoutHandler().logout(request, response, SecurityContextHolder.getContext().getAuthentication());
        return ResponseEntity.ok(ApiResponse.success("Signed out", null));
    }

    private void establish(Account account, HttpServletRequest request, HttpServletResponse response) {
        request.getSession();
        request.changeSessionId();
        csrfTokens.saveToken(null, request, response);
        var context = SecurityContextHolder.createEmptyContext();
        var authorities = account.role() == AccountStore.Role.ADMIN
            ? AuthorityUtils.createAuthorityList("ROLE_USER", "ROLE_ADMIN")
            : AuthorityUtils.createAuthorityList("ROLE_USER");
        var authentication = UsernamePasswordAuthenticationToken.authenticated(account.email(), null, authorities);
        authentication.setDetails(new AccountStore.Session(account.id(), account.authVersion(), account.role()));
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
    }

    static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    static int passwordBytes(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length;
    }

    private static AccountView view(Account account) {
        return new AccountView(account.name(), account.email(), account.experience(), account.workspace(),
            account.role(), account.shareWithAi(), account.privacyVersion());
    }

    private static ResponseEntity<?> unavailable() {
        return failure(HttpStatus.SERVICE_UNAVAILABLE, "ACCOUNT_SERVICE_UNAVAILABLE", "Account storage is unavailable.");
    }

    private static ResponseEntity<?> failure(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).body(ApiResponse.failure(code, message, null));
    }

    public record Availability(boolean available) {}
    public record Csrf(String header, String token) {}
    public record AccountView(String name, String email, String experience, JsonNode workspace,
                              AccountStore.Role role, boolean shareWithAi, long privacyVersion) {}
    public record Saved(String section) {}
    public record Registration(
        @NotBlank @Size(max = 80) String name,
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 12, max = 72) String password,
        @NotBlank @Size(max = 20) String experience,
        @AssertTrue boolean adult,
        @AssertTrue boolean terms
    ) {
        @Override public String toString() { return "Registration[redacted]"; }
    }
    public record Login(@Email @Size(max = 254) String email, @Size(max = 80) String name,
            @Size(max = 20) String experience, @NotBlank @Size(max = 72) String password) {
        @Override public String toString() { return "Login[redacted]"; }
    }
    public record WorkspaceChange(@NotNull JsonNode value, @Size(max = 254) String accountEmail,
                                  @jakarta.validation.constraints.PositiveOrZero Long privacyVersion) {}
}
