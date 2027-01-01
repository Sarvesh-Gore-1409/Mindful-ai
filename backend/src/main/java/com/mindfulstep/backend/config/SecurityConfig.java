package com.mindfulstep.backend.config;

import com.mindfulstep.backend.account.AccountSessionVersionFilter;
import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import tools.jackson.databind.ObjectMapper;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;

@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, Environment environment, ObjectMapper json,
            SecurityContextRepository contexts, CsrfTokenRepository csrfTokens,
            ObjectProvider<AccountStore> stores) throws Exception {
        http
            .cors(Customizer.withDefaults())
            .csrf(csrf -> csrf.csrfTokenRepository(csrfTokens)
                .ignoringRequestMatchers(
                    org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.withDefaults()
                        .matcher(HttpMethod.POST, "/api/v1/extension/exchange"),
                    org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.withDefaults()
                        .matcher(HttpMethod.DELETE, "/api/v1/extension/session"),
                    org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.withDefaults()
                        .matcher(HttpMethod.POST, "/api/v1/activity/sync"),
                    org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.withDefaults()
                        .matcher(HttpMethod.PATCH, "/api/v1/activity/consent"),
                    org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.withDefaults()
                        .matcher(HttpMethod.PATCH, "/api/v1/activity/extension-categories"),
                    org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.withDefaults()
                        .matcher(HttpMethod.POST, "/api/v1/detox/extension/check")))
            .addFilterAfter(new AccountSessionVersionFilter(stores, json), CsrfFilter.class)
            .addFilterAfter(new SensitiveRequestLimitFilter(json), AccountSessionVersionFilter.class)
            .securityContext(security -> security.securityContextRepository(contexts))
            .requestCache(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable)
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, ex) -> {
                    String path = request.getRequestURI().substring(request.getContextPath().length());
                    if (AccountSessionVersionFilter.isAccountPath(path)) {
                        writeError(response, json, HttpServletResponse.SC_UNAUTHORIZED, "SIGN_IN_REQUIRED", "Sign in to continue.");
                    } else {
                        forbidden(response, json);
                    }
                })
                .accessDeniedHandler((request, response, ex) -> forbidden(response, json))
            )
            .authorizeHttpRequests(auth -> {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/health", "/actuator/health").permitAll();
                if (environment.matchesProfiles("perimeter")) {
                    auth.requestMatchers("/api/v1/admin/**").access(
                        AdminGateway.require(environment.getProperty("ADMIN_GATEWAY_SECRET")));
                } else {
                    auth.requestMatchers("/api/v1/admin/**").hasRole("ADMIN");
                }
                auth.requestMatchers("/api/v1/privacy", "/api/v1/privacy/**").hasRole("USER");
                if (environment.matchesProfiles("dev & !prod")) {
                    auth.requestMatchers(HttpMethod.GET, "/api/v1/system/info", "/api/v1/system/readiness",
                        "/api/v1/ai/status", "/api/v1/ai/info").permitAll();
                }
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/status", "/api/v1/auth/csrf").permitAll();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login",
                    "/api/v1/auth/forgot-password", "/api/v1/auth/reset-password").permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/me", "/api/v1/auth/arcade").authenticated();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/rewards", "/api/v1/analytics").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/rewards/timer").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/arcade", "/api/v1/ai/chat").authenticated();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/roadmap", "/api/v1/timetable").authenticated();
                auth.requestMatchers(HttpMethod.PUT, "/api/v1/timetable").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/timetable/generate", "/api/v1/timetable/regenerate").authenticated();
                auth.requestMatchers(HttpMethod.PATCH, "/api/v1/timetable/activities/*/status").authenticated();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/resources/videos", "/api/v1/resources/courses",
                    "/api/v1/resources/saved").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/resources/save", "/api/v1/resources/attach").authenticated();
                auth.requestMatchers(HttpMethod.DELETE, "/api/v1/resources/saved/*").authenticated();
                auth.requestMatchers(HttpMethod.PATCH, "/api/v1/resources/saved/*/completion").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/career/recommendations", "/api/v1/career/select",
                    "/api/v1/roadmap/generate").authenticated();
                auth.requestMatchers(HttpMethod.PATCH, "/api/v1/roadmap/concepts/*/progress").authenticated();
                auth.requestMatchers(HttpMethod.PUT, "/api/v1/auth/workspace/*").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/game-rounds", "/api/v1/auth/game-rounds/**").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/logout", "/api/v1/auth/extension/pair",
                    "/api/v1/auth/extension/revoke").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/extension/exchange").permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/extension/session").permitAll();
                auth.requestMatchers(HttpMethod.DELETE, "/api/v1/extension/session").permitAll();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/activity/sync").permitAll();
                auth.requestMatchers(HttpMethod.PATCH, "/api/v1/activity/consent").permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/activity/consent").permitAll();
                auth.requestMatchers(HttpMethod.PATCH, "/api/v1/activity/extension-categories").permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/activity/daily", "/api/v1/activity/weekly",
                    "/api/v1/activity/monthly", "/api/v1/activity/top-websites").authenticated();
                auth.requestMatchers(HttpMethod.PATCH, "/api/v1/activity/categories").authenticated();
                auth.requestMatchers(HttpMethod.DELETE, "/api/v1/activity/history").authenticated();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/detox").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/detox/approve", "/api/v1/detox/suggestion").authenticated();
                auth.requestMatchers(HttpMethod.PATCH, "/api/v1/detox/plan").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/detox/extension/check").permitAll();
                auth.anyRequest().denyAll();
            });

        return http.build();
    }

    private static void forbidden(HttpServletResponse response, ObjectMapper json) throws IOException {
        writeError(response, json, HttpServletResponse.SC_FORBIDDEN, "FORBIDDEN", "Access forbidden");
    }

    private static void writeError(HttpServletResponse response, ObjectMapper json, int status, String code,
            String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        json.writeValue(response.getOutputStream(), ApiResponse.failure(code, message, null));
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public CsrfTokenRepository csrfTokenRepository() {
        return new HttpSessionCsrfTokenRepository();
    }

    /**
     * Explicit empty UserDetailsService prevents Spring Boot from generating
     * a default user and printing a development password at startup while
     * keeping the SecurityFilterChain active.
     */
    @Bean
    public UserDetailsService userDetailsService() {
        return username -> {
            throw new UsernameNotFoundException("No local users configured in foundation phase");
        };
    }
}
