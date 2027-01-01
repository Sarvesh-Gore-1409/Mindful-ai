package com.mindfulstep.backend.config;

import static org.assertj.core.api.Assertions.*;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import tools.jackson.databind.ObjectMapper;

class PerimeterTest {
    @Test
    void requiresBothGatewayAndAdminRole() {
        assertThatThrownBy(() -> AdminGateway.require(null)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> AdminGateway.require("")).isInstanceOf(IllegalStateException.class);
        var secret = (UUID.randomUUID().toString() + UUID.randomUUID()).replace("-", "");
        var gateway = AdminGateway.require(secret);
        var admin = new UsernamePasswordAuthenticationToken("admin", null, AuthorityUtils.createAuthorityList("ROLE_ADMIN"));
        var user = new UsernamePasswordAuthenticationToken("user", null, AuthorityUtils.createAuthorityList("ROLE_USER"));
        var request = new MockHttpServletRequest("GET", "/api/v1/admin/overview");
        var context = new RequestAuthorizationContext(request);
        request.addHeader("Cf-Access-Authenticated-User-Email", "admin@example.test");
        assertThat(gateway.authorize(() -> admin, context).isGranted()).isFalse();
        request.addHeader(AdminGateway.HEADER, "invalid");
        assertThat(gateway.authorize(() -> admin, context).isGranted()).isFalse();
        request.removeHeader(AdminGateway.HEADER);
        request.addHeader(AdminGateway.HEADER, secret);
        assertThat(gateway.authorize(() -> user, context).isGranted()).isFalse();
        assertThat(gateway.authorize(() -> admin, context).isGranted()).isTrue();
        request.addHeader(AdminGateway.HEADER, secret);
        assertThat(gateway.authorize(() -> admin, context).isGranted()).isFalse();
    }

    @Test
    void sharesQuotasAcrossRelatedEndpointsAndSeparatesClients() {
        var filter = new SensitiveRequestLimitFilter(new ObjectMapper());
        var chat = SensitiveRequestLimitFilter.rule("POST", "/api/v1/ai/chat");
        var career = SensitiveRequestLimitFilter.rule("POST", "/api/v1/career/recommendations");
        var forgot = SensitiveRequestLimitFilter.rule("POST", "/api/v1/auth/forgot-password");
        var reset = SensitiveRequestLimitFilter.rule("POST", "/api/v1/auth/reset-password");
        assertThat(chat.perAccount()).isTrue();
        assertThat(forgot.perAccount()).isFalse();
        for (int i = 0; i < 36; i++) assertThat(filter.waitSeconds(chat, "one", 0)).isZero();
        assertThat(filter.waitSeconds(career, "one", 1)).isPositive();
        assertThat(filter.waitSeconds(career, "two", 1)).isZero();
        assertThat(filter.waitSeconds(chat, "one", 60_000)).isZero();
        for (int i = 0; i < 40; i++) assertThat(filter.waitSeconds(forgot, "ip", 0)).isZero();
        assertThat(filter.waitSeconds(reset, "ip", 1)).isPositive();
        assertThat(SensitiveRequestLimitFilter.rule("OPTIONS", "/api/v1/ai/chat")).isNull();
        assertThat(SensitiveRequestLimitFilter.rule("POST", "/api/v1/activity/sync")).isNull();
    }
}
