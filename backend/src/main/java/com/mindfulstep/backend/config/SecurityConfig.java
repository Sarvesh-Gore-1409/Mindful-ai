package com.mindfulstep.backend.config;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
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
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;

@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, Environment environment, ObjectMapper json,
            SecurityContextRepository contexts, CsrfTokenRepository csrfTokens) throws Exception {
        http
            .cors(Customizer.withDefaults())
            .csrf(csrf -> csrf.csrfTokenRepository(csrfTokens))
            .securityContext(security -> security.securityContextRepository(contexts))
            .requestCache(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable)
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, ex) -> {
                    if (request.getRequestURI().substring(request.getContextPath().length()).startsWith("/api/v1/auth/")) {
                        writeError(response, json, HttpServletResponse.SC_UNAUTHORIZED, "SIGN_IN_REQUIRED", "Sign in to continue.");
                    } else {
                        forbidden(response, json);
                    }
                })
                .accessDeniedHandler((request, response, ex) -> forbidden(response, json))
            )
            .authorizeHttpRequests(auth -> {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/health", "/actuator/health").permitAll();
                if (environment.matchesProfiles("dev & !prod")) {
                    auth.requestMatchers(HttpMethod.GET, "/api/v1/system/info", "/api/v1/system/readiness").permitAll();
                }
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/status", "/api/v1/auth/csrf").permitAll();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login").permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/me").authenticated();
                auth.requestMatchers(HttpMethod.PUT, "/api/v1/auth/workspace/*").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/logout").authenticated();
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
