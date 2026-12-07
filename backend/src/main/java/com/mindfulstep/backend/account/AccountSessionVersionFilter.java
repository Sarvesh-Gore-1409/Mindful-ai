package com.mindfulstep.backend.account;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

public class AccountSessionVersionFilter extends OncePerRequestFilter {
    private final ObjectProvider<AccountStore> stores;
    private final ObjectMapper json;

    public AccountSessionVersionFilter(ObjectProvider<AccountStore> stores, ObjectMapper json) {
        this.stores = stores;
        this.json = json;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        return !path.startsWith("/api/v1/auth/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication instanceof UsernamePasswordAuthenticationToken account && account.isAuthenticated()) {
            long signedVersion = account.getDetails() instanceof Long stored ? stored : 0;
            var store = stores.getIfAvailable();
            try {
                if (store == null || store.authVersion(account.getName()) != signedVersion) {
                    SecurityContextHolder.clearContext();
                    var session = request.getSession(false);
                    if (session != null) {
                        try {
                            session.invalidate();
                        } catch (IllegalStateException ex) {
                            // Another request already invalidated the same session.
                        }
                    }
                }
            } catch (DataAccessException ex) {
                response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                json.writeValue(response.getOutputStream(), ApiResponse.failure("ACCOUNT_SERVICE_UNAVAILABLE",
                    "Account storage is unavailable.", null));
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
