package com.mindfulstep.backend.config;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.authorization.AuthorityAuthorizationManager;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;

/** Only the Access-validated listener injects this private proxy credential. */
final class AdminGateway {
    static final String HEADER = "X-MindfulStep-Admin-Gateway";

    private AdminGateway() {}

    static AuthorizationManager<RequestAuthorizationContext> require(String secret) {
        if (secret == null || !secret.matches("[a-f0-9]{64}")) {
            throw new IllegalStateException("The perimeter profile requires a 32-byte hex ADMIN_GATEWAY_SECRET");
        }
        byte[] expected = secret.getBytes(StandardCharsets.US_ASCII);
        AuthorityAuthorizationManager<RequestAuthorizationContext> admin =
            AuthorityAuthorizationManager.hasRole("ADMIN");
        return (authentication, context) -> {
            var headers = context.getRequest().getHeaders(HEADER);
            if (!headers.hasMoreElements()
                    || !MessageDigest.isEqual(expected, headers.nextElement().getBytes(StandardCharsets.US_ASCII))
                    || headers.hasMoreElements()) {
                return new AuthorizationDecision(false);
            }
            return admin.authorize(authentication, context);
        };
    }
}
