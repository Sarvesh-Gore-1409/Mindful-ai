package com.mindfulstep.backend.account;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@Profile("(dev | prod) & !test & !bootstrap")
class PasswordRecoveryStore {
    static final int TOKEN_LIFETIME_MINUTES = 15;
    static final long RATE_WINDOW_SECONDS = 15 * 60;
    private final JdbcTemplate jdbc;

    PasswordRecoveryStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public boolean reserve(byte[] bucket, int limit, Instant now) {
        long window = Math.floorDiv(now.getEpochSecond(), RATE_WINDOW_SECONDS) * RATE_WINDOW_SECONDS;
        jdbc.update("""
            INSERT INTO password_recovery_rate_limit(bucket_key, window_start, attempts)
            VALUES (?, ?, 1)
            ON DUPLICATE KEY UPDATE
                attempts = IF(window_start = ?, LEAST(attempts + 1, ?), 1),
                window_start = ?
            """, bucket, window, window, limit + 1, window);
        Integer count = jdbc.queryForObject(
            "SELECT attempts FROM password_recovery_rate_limit WHERE bucket_key = ?", Integer.class, bucket);
        return count != null && count <= limit;
    }

    @Transactional
    public boolean issue(String email, byte[] hash) {
        Long user = jdbc.query("SELECT id FROM user_account WHERE email = ? AND is_active = 1 FOR UPDATE",
            (row, index) -> row.getLong("id"), email).stream().findFirst().orElse(null);
        if (user == null) return false;

        LocalDateTime now = utcNow();
        jdbc.update("""
            INSERT INTO password_reset_token(user_id, token_hash, created_at, expires_at)
            VALUES (?, ?, ?, ?)
            """, user, hash, now, now.plusMinutes(TOKEN_LIFETIME_MINUTES));
        return true;
    }

    @Transactional
    public boolean reset(byte[] hash, String passwordHash) {
        Long user = jdbc.query("SELECT user_id FROM password_reset_token WHERE token_hash = ?",
            (row, index) -> row.getLong("user_id"), hash).stream().findFirst().orElse(null);
        if (user == null) return false;

        // Serialize issuance and redemption for this user, even for different outstanding tokens.
        boolean accountExists = !jdbc.query("SELECT id FROM user_account WHERE id = ? AND is_active = 1 FOR UPDATE",
            (row, index) -> row.getLong("id"), user).isEmpty();
        if (!accountExists) return false;

        LocalDateTime now = utcNow();
        int consumed = jdbc.update("""
            UPDATE password_reset_token SET used_at = ?
            WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
            """, now, hash, now);
        if (consumed != 1) return false;

        jdbc.update("UPDATE user_account SET password_hash = ?, auth_version = auth_version + 1 WHERE id = ?",
            passwordHash, user);
        jdbc.update("UPDATE password_reset_token SET used_at = ? WHERE user_id = ? AND used_at IS NULL",
            now, user);
        return true;
    }

    @Scheduled(cron = "0 15 3 * * *", zone = "UTC")
    public void removeExpiredRecords() {
        Instant cutoff = Instant.now().minus(1, ChronoUnit.DAYS);
        jdbc.update("DELETE FROM password_reset_token WHERE expires_at < ?",
            LocalDateTime.ofInstant(cutoff, ZoneOffset.UTC));
        jdbc.update("DELETE FROM password_recovery_rate_limit WHERE window_start < ?", cutoff.getEpochSecond());
    }

    private static LocalDateTime utcNow() {
        return LocalDateTime.ofInstant(Instant.now(), ZoneOffset.UTC);
    }
}
