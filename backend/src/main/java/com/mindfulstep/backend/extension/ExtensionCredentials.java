package com.mindfulstep.backend.extension;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
public class ExtensionCredentials {
    static final String SCOPE = "activity:sync";
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate jdbc;

    ExtensionCredentials(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    record Code(String code, Instant expiresAt) {
        @Override public String toString() { return "PairingCode[redacted]"; }
    }
    record Grant(String token, String scope, Instant expiresAt) {
        @Override public String toString() { return "ExtensionGrant[redacted]"; }
    }
    private record Account(long id, long version) {}
    private record Pending(long userId, long version, String challenge) {}

    @Transactional
    Code pair(String email, String challenge) {
        Account account = jdbc.query("SELECT id, auth_version FROM user_account WHERE email = ? AND is_active = 1 FOR UPDATE",
            (row, index) -> new Account(row.getLong(1), row.getLong(2)), email)
            .stream().findFirst().orElseThrow(ExtensionCredentials::unauthorized);
        jdbc.update("DELETE FROM extension_pairing WHERE user_id = ? AND expires_at <= UTC_TIMESTAMP(6)", account.id());
        Integer active = jdbc.queryForObject("SELECT COUNT(*) FROM extension_pairing WHERE user_id = ?",
            Integer.class, account.id());
        if (active != null && active >= 6) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Wait for an earlier pairing code to expire.");
        }
        String code = secret();
        Instant expires = Instant.now().plus(5, ChronoUnit.MINUTES);
        jdbc.update("""
            INSERT INTO extension_pairing(code_hash, user_id, verifier_challenge, auth_version, expires_at)
            VALUES (?, ?, ?, ?, ?)
            """, hash(code), account.id(), challenge, account.version(), LocalDateTime.ofInstant(expires, ZoneOffset.UTC));
        return new Code(code, expires);
    }

    @Transactional
    Grant exchange(String code, String verifier) {
        String codeHash = hash(code);
        var pending = jdbc.query("""
            SELECT p.user_id, p.auth_version, p.verifier_challenge
            FROM extension_pairing p JOIN user_account a ON p.user_id = a.id
            WHERE p.code_hash = ? AND p.expires_at > UTC_TIMESTAMP(6) AND a.auth_version = p.auth_version AND a.is_active = 1
            FOR UPDATE
            """, (row, index) -> new Pending(row.getLong(1), row.getLong(2), row.getString(3)), codeHash)
            .stream().findFirst().orElseThrow(ExtensionCredentials::unauthorized);
        byte[] supplied = Base64.getUrlEncoder().withoutPadding().encode(digest(verifier));
        if (!MessageDigest.isEqual(supplied, pending.challenge().getBytes(StandardCharsets.US_ASCII))) {
            throw unauthorized();
        }
        jdbc.update("DELETE FROM extension_pairing WHERE code_hash = ?", codeHash);
        jdbc.update("""
            DELETE FROM extension_credential WHERE user_id = ? AND (expires_at <= UTC_TIMESTAMP(6) OR auth_version <> ?)
            """, pending.userId(), pending.version());
        Integer active = jdbc.queryForObject("SELECT COUNT(*) FROM extension_credential WHERE user_id = ?",
            Integer.class, pending.userId());
        if (active != null && active >= 10) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Disconnect an existing extension from your dashboard before linking another.");
        }
        String token = secret();
        Instant expires = Instant.now().plus(30, ChronoUnit.DAYS);
        jdbc.update("""
            INSERT INTO extension_credential(token_hash, user_id, auth_version, expires_at) VALUES (?, ?, ?, ?)
            """, hash(token), pending.userId(), pending.version(), LocalDateTime.ofInstant(expires, ZoneOffset.UTC));
        return new Grant(token, SCOPE, expires);
    }

    Optional<Instant> authorize(String token) {
        return jdbc.query("""
            SELECT e.expires_at FROM extension_credential e JOIN user_account a ON e.user_id = a.id
            WHERE e.token_hash = ? AND e.expires_at > UTC_TIMESTAMP(6) AND e.auth_version = a.auth_version AND a.is_active = 1
            """, (row, index) -> row.getObject(1, LocalDateTime.class).toInstant(ZoneOffset.UTC), hash(token)).stream().findFirst();
    }

    public Optional<Long> ownerId(String token) {
        return jdbc.query("""
            SELECT e.user_id FROM extension_credential e JOIN user_account a ON e.user_id = a.id
            WHERE e.token_hash = ? AND e.expires_at > UTC_TIMESTAMP(6)
              AND e.auth_version = a.auth_version AND a.is_active = 1
            """, (row, index) -> row.getLong(1), hash(token)).stream().findFirst();
    }

    void revoke(String token) {
        jdbc.update("DELETE FROM extension_credential WHERE token_hash = ?", hash(token));
    }

    @Transactional
    void revokeAll(String email) {
        jdbc.queryForList("SELECT id FROM user_account WHERE email = ? FOR UPDATE", Long.class, email);
        jdbc.update("""
            DELETE p FROM extension_pairing p JOIN user_account a ON p.user_id = a.id WHERE a.email = ?
            """, email);
        jdbc.update("""
            DELETE e FROM extension_credential e JOIN user_account a ON e.user_id = a.id WHERE a.email = ?
            """, email);
    }

    private static String secret() {
        var data = new byte[32];
        RANDOM.nextBytes(data);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(data);
    }

    private static String hash(String value) {
        return HexFormat.of().formatHex(digest(value));
    }

    private static byte[] digest(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.US_ASCII));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }

    public static ResponseStatusException unauthorized() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "This extension code or connection is invalid or expired.");
    }
}
