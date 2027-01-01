package com.mindfulstep.backend.account;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Set;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.dao.DataAccessException;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
class PasswordRecoveryService {
    enum ResetResult { CHANGED, INVALID_LINK, LIMITED }

    private static final Logger log = LoggerFactory.getLogger(PasswordRecoveryService.class);
    private static final Pattern TOKEN = Pattern.compile("[A-Za-z0-9_-]{43}");
    private static final Set<String> LOOPBACK_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]");
    private static final int REQUESTS_PER_IP = 20;
    private static final int REQUESTS_PER_EMAIL = 3;
    private static final int RESETS_PER_IP = 15;

    private final PasswordRecoveryStore store;
    private final PasswordEncoder passwords;
    private final JavaMailSender mail;
    private final Executor executor;
    private final String from;
    private final URI resetPage;
    private final boolean smtpConfigured;
    private final SecureRandom random = new SecureRandom();

    PasswordRecoveryService(PasswordRecoveryStore store, PasswordEncoder passwords,
            ObjectProvider<JavaMailSender> mail, @Qualifier("passwordRecoveryExecutor") Executor executor,
            @Value("${app.password-recovery.from}") String from,
            @Value("${app.password-recovery.reset-url}") String resetUrl,
            @Value("${spring.mail.host}") String smtpHost,
            @Value("${spring.mail.properties.mail.smtp.auth}") boolean smtpAuth,
            @Value("${spring.mail.username}") String smtpUsername,
            @Value("${spring.mail.password}") String smtpPassword, Environment environment) {
        this.store = store;
        this.passwords = passwords;
        this.mail = mail.getIfAvailable();
        this.executor = executor;
        this.from = from.strip();
        this.resetPage = resetPage(resetUrl, environment.matchesProfiles("dev & !prod"));
        this.smtpConfigured = !smtpHost.isBlank()
            && (!smtpAuth || (!smtpUsername.isBlank() && !smtpPassword.isBlank()));
    }

    boolean canSend() {
        return mail != null && smtpConfigured && !from.isBlank() && resetPage != null;
    }

    void request(String email, String ip) {
        Instant now = Instant.now();
        if (!store.reserve(digest("forgot:ip:" + ip), REQUESTS_PER_IP, now)
                || !store.reserve(digest("forgot:email:" + email), REQUESTS_PER_EMAIL, now)) return;
        // Queue the same work for known and unknown addresses. SMTP timing stays off the request path.
        try {
            executor.execute(() -> sendIfRegistered(email));
        } catch (RejectedExecutionException ex) {
            log.warn("Password recovery delivery queue is full");
        }
    }

    ResetResult reset(String token, String password, String ip) {
        if (!store.reserve(digest("reset:ip:" + ip), RESETS_PER_IP, Instant.now())) return ResetResult.LIMITED;
        if (!TOKEN.matcher(token).matches()) return ResetResult.INVALID_LINK;
        return store.reset(digest(token), passwords.encode(password))
            ? ResetResult.CHANGED : ResetResult.INVALID_LINK;
    }

    private void sendIfRegistered(String email) {
        byte[] secret = new byte[32];
        random.nextBytes(secret);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        try {
            if (!store.issue(email, digest(token))) return;
            var message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(email);
            message.setSubject("Reset your MindfulStep AI password");
            message.setText("""
                You requested a password reset for MindfulStep AI.

                Open this link within %d minutes to choose a new password:
                %s#token=%s

                If you did not request a reset, you can ignore this email.
                """.formatted(PasswordRecoveryStore.TOKEN_LIFETIME_MINUTES, resetPage.toASCIIString(), token));
            mail.send(message);
        } catch (MailException ex) {
            log.warn("Password recovery email could not be sent");
        } catch (DataAccessException ex) {
            log.warn("Password recovery token could not be saved");
        }
    }

    private static URI resetPage(String setting, boolean allowLoopback) {
        try {
            URI uri = URI.create(setting.strip());
            String host = uri.getHost();
            boolean permitted = "https".equalsIgnoreCase(uri.getScheme())
                || (allowLoopback && "http".equalsIgnoreCase(uri.getScheme())
                    && host != null && LOOPBACK_HOSTS.contains(host.toLowerCase(java.util.Locale.ROOT)));
            return permitted && host != null && uri.getUserInfo() == null
                && uri.getRawQuery() == null && uri.getRawFragment() == null
                && uri.getPath().endsWith("/reset-password") ? uri : null;
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static byte[] digest(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }
}
