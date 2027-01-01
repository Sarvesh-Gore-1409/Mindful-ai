package com.mindfulstep.backend.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@Tag("integration")
@SpringBootTest(properties = "debug=false")
@ActiveProfiles({"dev", "integration"})
class PasswordRecoveryStoreIntegrationTest {
    @Autowired PasswordRecoveryStore recovery;
    @Autowired AccountStore accounts;
    @Autowired JdbcTemplate jdbc;
    private final String email = "recovery-" + UUID.randomUUID() + "@example.test";

    @AfterEach
    void removeFixture() {
        jdbc.update("DELETE FROM user_account WHERE email = ?", email);
    }

    @Test
    void rejectsExpiredMissingAndUsedTokensAndInvalidatesSiblingLinks() {
        accounts.create(email, "Recovery test", "initial-hash", "genZ");
        byte[] expired = bytes();
        byte[] first = bytes();
        byte[] second = bytes();
        assertThat(recovery.issue("missing-" + email, bytes())).isFalse();
        assertThat(recovery.issue(email, expired)).isTrue();
        assertThat(recovery.issue(email, first)).isTrue();
        assertThat(recovery.issue(email, second)).isTrue();
        assertThat(jdbc.queryForObject("""
            SELECT TIMESTAMPDIFF(SECOND, created_at, expires_at) FROM password_reset_token WHERE token_hash = ?
            """, Integer.class, first)).isEqualTo(900);
        jdbc.update("UPDATE password_reset_token SET expires_at = ? WHERE token_hash = ?",
            LocalDateTime.now(ZoneOffset.UTC).minusSeconds(1), expired);
        assertThat(recovery.reset(expired, "expired-hash")).isFalse();
        assertThat(recovery.reset(bytes(), "missing-hash")).isFalse();
        assertThat(accounts.authVersion(email)).isZero();
        assertThat(recovery.reset(first, "updated-hash")).isTrue();
        assertThat(recovery.reset(first, "reuse-hash")).isFalse();
        assertThat(recovery.reset(second, "sibling-hash")).isFalse();
        assertThat(accounts.find(email).orElseThrow().passwordHash()).isEqualTo("updated-hash");
        assertThat(accounts.authVersion(email)).isEqualTo(1);
    }

    @Test
    void onlyOneConcurrentRedemptionChangesThePassword() throws Exception {
        accounts.create(email, "Recovery race test", "initial-hash", "genZ");
        byte[] first = bytes();
        byte[] second = bytes();
        recovery.issue(email, first);
        recovery.issue(email, second);
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(2);
        try {
            var a = pool.submit(() -> {
                ready.countDown();
                start.await();
                return recovery.reset(first, "first-hash");
            });
            var b = pool.submit(() -> {
                ready.countDown();
                start.await();
                return recovery.reset(second, "second-hash");
            });
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            boolean winner = a.get(10, TimeUnit.SECONDS);
            assertThat(b.get(10, TimeUnit.SECONDS)).isEqualTo(!winner);
            assertThat(accounts.authVersion(email)).isEqualTo(1);
            assertThat(accounts.find(email).orElseThrow().passwordHash()).isEqualTo(winner ? "first-hash" : "second-hash");
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void databaseRateBucketsAllowAQuotaPerWindow() {
        byte[] bucket = bytes();
        var window = Instant.parse("2026-12-07T12:00:00Z");
        try {
            assertThat(recovery.reserve(bucket, 2, window)).isTrue();
            assertThat(recovery.reserve(bucket, 2, window)).isTrue();
            assertThat(recovery.reserve(bucket, 2, window)).isFalse();
            assertThat(recovery.reserve(bucket, 2, window.plusSeconds(900))).isTrue();
        } finally {
            jdbc.update("DELETE FROM password_recovery_rate_limit WHERE bucket_key = ?", bucket);
        }
    }

    private static byte[] bytes() {
        var result = new byte[32];
        new SecureRandom().nextBytes(result);
        return result;
    }
}
