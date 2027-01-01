package com.mindfulstep.backend.common.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestCorrelationFilter extends OncePerRequestFilter {
    public static final String HEADER = "X-Request-ID";
    public static final String MDC_KEY = "requestId";

    private static final Logger log = LoggerFactory.getLogger(RequestCorrelationFilter.class);
    private static final Pattern CLIENT_ID = Pattern.compile("[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}");
    private static final Set<String> ROUTES = Set.of(
        "/api/v1/health", "/api/v1/system/info", "/api/v1/system/readiness", "/actuator/health",
        "/api/v1/ai/status", "/api/v1/ai/info"
    );

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {
        String supplied = request.getHeader(HEADER);
        String id = supplied != null && CLIENT_ID.matcher(supplied).matches()
            ? supplied : UUID.randomUUID().toString();
        long start = System.nanoTime();
        String path = request.getRequestURI().substring(request.getContextPath().length());
        String route = ROUTES.contains(path) ? path : "[other]";
        response.setHeader(HEADER, id);
        try (MDC.MDCCloseable ignored = MDC.putCloseable(MDC_KEY, id)) {
            chain.doFilter(request, response);
        } finally {
            log.info("requestId={} method={} route={} status={} durationMs={}", id, request.getMethod(),
                route, response.getStatus(), TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start));
        }
    }
}
