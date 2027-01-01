# Password recovery

## Configure SMTP and the reset URL

Set the following environment variables for Spring Boot. Copy the names from [backend/.env.example](../../backend/.env.example) to your shell or deployment secret store. Spring Boot reads the process environment. Keep SMTP credentials out of the frontend and Git.

| Variable                                          | Purpose                                                                                                                                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SMTP_HOST`, `SMTP_PORT`                          | SMTP provider host and port. The default port is `587`.                                                                                                                                  |
| `SMTP_USERNAME`, `SMTP_PASSWORD`                  | Credentials supplied by the SMTP provider when `SMTP_AUTH=true`.                                                                                                                         |
| `SMTP_FROM`                                       | Sender address approved by the provider.                                                                                                                                                 |
| `SMTP_AUTH`                                       | Defaults to `true`. Use `false` for a local SMTP capture server that accepts anonymous mail.                                                                                             |
| `SMTP_STARTTLS_ENABLED`, `SMTP_STARTTLS_REQUIRED` | Both default to `true` for port `587`. A local capture server can set both to `false`.                                                                                                   |
| `SMTP_SSL_ENABLED`                                | Defaults to `false`. For provider-managed implicit TLS on port `465`, enable SSL and disable the STARTTLS flags.                                                                         |
| `PASSWORD_RESET_URL`                              | Full frontend reset page URL, such as `https://your-app.example/reset-password`. Development permits HTTP on loopback. Production requires HTTPS. Set the actual frontend host and port. |

Run the backend with the `dev` profile and MySQL. Flyway V5 adds the recovery tables and the account session version without removing account records. For production, apply V5 before routing traffic to the updated application. Include the cohort-index and arcade migrations in version order if they are part of the same deployment. For a database already at V5, review the migration plan before adding earlier feature migrations.

The runtime database account needs the existing table read/write permissions, including DELETE for recovery record cleanup.

Missing host, sender, valid reset URL, or required SMTP credentials produces a generic HTTP 503 for email requests. A configured but unreachable provider can fail after the app has accepted a request. Check backend logs for the generic delivery warning and verify delivery with an inbox you control. A previously issued token can still be redeemed if SMTP is offline.

## How recovery works

- The [recovery endpoints](../api/api-foundation.md#password-recovery) use the existing session CSRF token, and requests without it are rejected.
- Forgot Password returns the same acceptance message for an existing, unknown, or throttled address. Only registered accounts receive mail. A bounded queue handles delivery separately from the HTTP response. An accepted request can be repeated later if the queue or provider was unavailable.
- Requests are limited in MySQL to three per normalized email and 20 per client IP in each 15-minute window. Reset attempts are limited to 15 per client IP per window. Configure a trusted forwarding setup when running behind a reverse proxy so client IPs are resolved correctly.
- A token is generated from 32 random bytes, stored only as a SHA-256 hash, and expires after 15 minutes. The frontend captures the token from the link fragment and removes it from the address bar. A page reload after that removal requires reopening the original email link.
- Reset, password update, invalidation of outstanding recovery links, and account session version increment are transactional. A previous session is rejected at its next protected request. Daily cleanup removes expired token records and old rate buckets.
- For troubleshooting, use the safe error code and request ID. Keep reset links, tokens, passwords and recipient addresses out of logs and issue reports.

## Step 1 completion checklist

| Item                          | Status                                                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Forgot Password API           | Completed                                                                                                                                              |
| Reset Password API            | Completed                                                                                                                                              |
| MySQL token table             | Flyway V5 applied in isolated MySQL                                                                                                                    |
| SMTP configured               | Local SMTP configured and exercised; configure credentials and the sender for deployment                                                               |
| Reset email received          | Verified using a local SMTP capture inbox with a synthetic account; external inbox verification is pending                                             |
| Password successfully changed | Verified in Chrome against Spring Boot and MySQL                                                                                                       |
| Frontend connected            | Forgot Password and Reset Password connected to the CSRF-protected APIs                                                                                |
| Security tests                | Verified CSRF enforcement, generic responses, throttling, expiry, invalid and used token rejection, concurrent token redemption and session revocation |
| Production build              | Frontend build and backend JAR packaging passed                                                                                                        |
| Git commit and GitHub push    | Approved for the recovery commit and push. Git records the commit and remote status.                                                                   |

Automated verification in the full local workspace passed 40 backend tests, 10 MySQL integration tests, and 65 frontend tests. The password-recovery-only commit was also verified separately with 33 backend and 50 frontend tests. TypeScript, ESLint and Vite production build passed. Maven Wrapper clean verification and JAR packaging ran in a separate build directory to preserve local preview databases.

The live browser check used the recovery preview on ports `5192` and `8090`. It tested password confirmation, the new password, rejection of the old password, revocation of two authenticated sessions, and preservation of the account’s saved workspace. Local SMTP delivery used a loopback-only capture server. An external SMTP provider was outside this verification.

## Changed files

- Spring Boot Mail dependency and environment settings in `backend/pom.xml`, `backend/src/main/resources/application.properties`, `.env.example`, and `backend/.env.example`.
- Recovery controller, service, store, worker configuration, and session version filter in [`backend/src/main/java/com/mindfulstep/backend/account/`](../../backend/src/main/java/com/mindfulstep/backend/account/), with updates to the existing account controller, account store, JDBC store, and Spring Security configuration.
- [Flyway V5 migration](../../backend/src/main/resources/db/migration/V5__add_password_recovery.sql) and recovery API and MySQL tests under [`backend/src/test/java/com/mindfulstep/backend/account/`](../../backend/src/test/java/com/mindfulstep/backend/account/).
- [Forgot Password page](../../frontend/src/pages/auth/ForgotPasswordPage.tsx), [Reset Password page](../../frontend/src/pages/auth/ResetPasswordPage.tsx), account API and validation, login link, route registration and demo regression test in `frontend/src/`.
- [API documentation](../api/api-foundation.md), [development progress](../development-progress.md), [integration inventory](../architecture/frontend-backend-status-and-backlog.md), and backend setup documentation.
