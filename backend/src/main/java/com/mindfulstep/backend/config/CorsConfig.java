package com.mindfulstep.backend.config;

import com.mindfulstep.backend.common.filter.RequestCorrelationFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.net.URI;
import java.util.Arrays;
import java.util.List;

@Configuration
public class CorsConfig {

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins}") String allowedOrigins) {
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
            .map(String::trim)
            .filter(origin -> !origin.isEmpty())
            .map(CorsConfig::explicitOrigin)
            .distinct()
            .toList();
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "OPTIONS"));
        config.setAllowedHeaders(List.of("Accept", "Content-Type", RequestCorrelationFilter.HEADER));
        config.setExposedHeaders(List.of(RequestCorrelationFilter.HEADER));
        config.setAllowCredentials(false);

        CorsConfiguration account = new CorsConfiguration(config);
        account.setAllowedMethods(List.of("GET", "POST", "PUT", "OPTIONS"));
        account.setAllowedHeaders(List.of("Accept", "Content-Type", "X-CSRF-TOKEN", RequestCorrelationFilter.HEADER));
        account.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/v1/auth/**", account);
        source.registerCorsConfiguration("/api/v1/ai/chat", account);
        source.registerCorsConfiguration("/api/v1/analytics", account);
        CorsConfiguration guidance = new CorsConfiguration(account);
        guidance.setAllowedMethods(List.of("GET", "POST", "PATCH", "OPTIONS"));
        source.registerCorsConfiguration("/api/v1/career/**", guidance);
        source.registerCorsConfiguration("/api/v1/roadmap", guidance);
        source.registerCorsConfiguration("/api/v1/roadmap/**", guidance);
        CorsConfiguration resources = new CorsConfiguration(account);
        resources.setAllowedMethods(List.of("GET", "POST", "PATCH", "DELETE", "OPTIONS"));
        source.registerCorsConfiguration("/api/v1/resources/**", resources);
        source.registerCorsConfiguration("/api/v1/privacy", resources);
        source.registerCorsConfiguration("/api/v1/privacy/**", resources);
        source.registerCorsConfiguration("/api/v1/admin/**", guidance);
        CorsConfiguration timetable = new CorsConfiguration(account);
        timetable.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "OPTIONS"));
        source.registerCorsConfiguration("/api/v1/timetable", timetable);
        source.registerCorsConfiguration("/api/v1/timetable/**", timetable);
        CorsConfiguration extension = new CorsConfiguration();
        extension.setAllowedOriginPatterns(List.of("chrome-extension://*"));
        extension.setAllowedMethods(List.of("GET", "POST", "PATCH", "DELETE", "OPTIONS"));
        extension.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        extension.setAllowCredentials(false);
        source.registerCorsConfiguration("/api/v1/extension/**", extension);
        source.registerCorsConfiguration("/api/v1/detox/extension/check", extension);
        source.registerCorsConfiguration("/api/v1/detox", guidance);
        source.registerCorsConfiguration("/api/v1/detox/**", guidance);
        for (String endpoint : List.of("sync", "consent", "extension-categories")) {
            source.registerCorsConfiguration("/api/v1/activity/" + endpoint, extension);
        }
        source.registerCorsConfiguration("/api/v1/activity/**", resources);
        source.registerCorsConfiguration("/api/v1/**", config);
        return source;
    }

    private static String explicitOrigin(String origin) {
        URI uri = URI.create(origin);
        if (!("http".equals(uri.getScheme()) || "https".equals(uri.getScheme()))
                || uri.getHost() == null || uri.getUserInfo() != null || !uri.getRawPath().isEmpty()
                || uri.getRawQuery() != null || uri.getRawFragment() != null) {
            throw new IllegalArgumentException("CORS requires explicit HTTP(S) origins without a path");
        }
        return origin;
    }
}
