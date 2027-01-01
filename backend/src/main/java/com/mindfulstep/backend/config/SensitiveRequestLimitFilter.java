package com.mindfulstep.backend.config;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

final class SensitiveRequestLimitFilter extends OncePerRequestFilter {
    private static final int MAX_BUCKETS = 10_000;
    private final ObjectMapper json;
    private final Map<String, Bucket> buckets = new HashMap<>();
    private long nextCleanup;

    SensitiveRequestLimitFilter(ObjectMapper json) { this.json = json; }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        Rule rule = rule(request.getMethod(), path);
        if (rule != null) {
            var principal = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            boolean signedIn = principal != null && principal.isAuthenticated()
                && !(principal instanceof org.springframework.security.authentication.AnonymousAuthenticationToken);
            String subject = rule.perAccount() && signedIn ? principal.getName() : request.getRemoteAddr();
            long wait = waitSeconds(rule, subject, System.currentTimeMillis());
            if (wait > 0) {
                response.setStatus(429);
                response.setHeader("Retry-After", Long.toString(wait));
                response.setHeader("Cache-Control", "no-store");
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                json.writeValue(response.getOutputStream(), ApiResponse.failure("RATE_LIMITED",
                    "Too many requests. Wait and try again.", null));
                return;
            }
        }
        chain.doFilter(request, response);
    }

    synchronized long waitSeconds(Rule rule, String subject, long now) {
        if (now >= nextCleanup) {
            buckets.values().removeIf(bucket -> bucket.until <= now);
            nextCleanup = now + 30_000;
        }
        String key = rule.name() + ":" + subject;
        var bucket = buckets.get(key);
        if (bucket == null || bucket.until <= now) {
            if (bucket == null && buckets.size() >= MAX_BUCKETS) return 30;
            bucket = new Bucket(now + rule.duration().toMillis());
            buckets.put(key, bucket);
        }
        if (bucket.count >= rule.max()) return Math.max(1L, (bucket.until - now + 999) / 1000);
        bucket.count++;
        return 0;
    }

    static Rule rule(String method, String path) {
        if ("POST".equals(method)) {
            return switch (path) {
                case "/api/v1/auth/login" -> new Rule("login", 20, Duration.ofMinutes(5), false);
                case "/api/v1/auth/register" -> new Rule("register", 10, Duration.ofMinutes(15), false);
                case "/api/v1/auth/forgot-password", "/api/v1/auth/reset-password" ->
                    new Rule("recovery", 40, Duration.ofMinutes(15), false);
                case "/api/v1/ai/chat", "/api/v1/career/recommendations", "/api/v1/roadmap/generate",
                     "/api/v1/detox/suggestion", "/api/v1/timetable/generate", "/api/v1/timetable/regenerate" ->
                    new Rule("ai", 36, Duration.ofMinutes(1), true);
                case "/api/v1/extension/exchange" -> new Rule("pair", 30, Duration.ofMinutes(5), false);
                default -> null;
            };
        }
        if ("GET".equals(method) && path.equals("/api/v1/auth/csrf")) {
            return new Rule("csrf", 120, Duration.ofMinutes(1), false);
        }
        if ("DELETE".equals(method) && path.equals("/api/v1/privacy/account")) {
            return new Rule("delete-account", 5, Duration.ofMinutes(15), true);
        }
        if ("GET".equals(method) && path.equals("/api/v1/privacy/export")) {
            return new Rule("export", 5, Duration.ofMinutes(5), true);
        }
        if ("PATCH".equals(method) && path.startsWith("/api/v1/admin/users/")) {
            return new Rule("admin-change", 30, Duration.ofMinutes(1), true);
        }
        return null;
    }

    record Rule(String name, int max, Duration duration, boolean perAccount) {}
    private static final class Bucket {
        final long until;
        int count;
        Bucket(long until) { this.until = until; }
    }
}
