# Phase 1 Step 8 verification

The starting branch was `develop` at `aa91c0d` with the verified Step 7 changes staged. The frontend baseline passed 31 tests and the backend baseline passed 13. Steps 1–6 were checked against their commits and verification records. The Step 7 index was preserved for separate review.

| # | Checklist item | Status and evidence |
| --- | --- | --- |
| 1 | Previous steps verified | PASS. Earlier commits, Step 7 staged changes and baseline tests reviewed |
| 2 | MySQL and HikariCP connectivity | PASS in the isolated MySQL 8.0.46 instance. Flyway applied both migrations, HikariCP connected with the runtime user, and readiness returned HTTP 200 |
| 3 | Spring Boot health APIs | PASS. Application liveness, native Actuator health and development info returned HTTP 200 on the local test-profile backend |
| 4 | Database readiness endpoint | PASS. Live HTTP 503 with an unconfigured datasource. Automated tests verified 200 ready, 503 down and JDBC cleanup |
| 5 | API envelopes and exception handling | PASS. Stable error codes, UTC timestamps and sanitized errors verified |
| 6 | Request correlation | PASS. Valid caller ID echoed, invalid ID replaced, JSON and header matched, logging context cleared |
| 7 | Secure CORS | PASS. Allowed-origin preflight succeeded. Disallowed origin received 403 without an approving header. Chrome read the permitted API response |
| 8 | Spring Security | PASS. Health stayed public. Diagnostics outside development, other endpoints and unauthorized writes were denied |
| 9 | Frontend environment | PASS. Zod validates HTTP(S) URLs, timeout and diagnostics flag and rejects embedded credentials |
| 10 | Axios and API validation | PASS. Runtime schema checks, cancellation, request metadata and normalized errors verified |
| 11 | TanStack Query | PASS. Live service checks, cancellation, bounded retries and manual refresh verified |
| 12 | Connection status component | PASS. Settings distinguishes reachability from database readiness and supports retry |
| 13 | Development diagnostics | PASS. Opt-in route displays sanitized response details and clears results. The production build excludes it |
| 14 | Postman collection | PASS. Newman passed 8 requests and 32 assertions in both the unavailable and ready database scenarios |
| 15 | Backend tests | PASS. 26 standard tests passed, including account registration, CSRF, session rotation, and scoped workspace saves. All 7 dedicated MySQL tests passed |
| 16 | Frontend tests | PASS. 47 Vitest tests across 10 files |
| 17 | End-to-end connectivity | PASS. Chrome registered and signed in through React and Spring Boot, and recovered saved workspace data from MySQL after signing out and back in |
| 18 | Failure and recovery | PASS. Browser and automated tests covered interrupted requests, retry, database outage, timeout and invalid response |
| 19 | Step 7 regression | PASS. Step 7 Vitest suite passed and Chrome verified that focus and rewards survived an outage and a cohort switch |
| 20 | Builds, documentation and Git commit | PENDING COMMIT. The executable Spring Boot JAR and frontend production build succeeded, and the local run instructions were updated. The existing Git index was left in place |

## Failure and recovery evidence

| Scenario | Actual result |
| --- | --- |
| Backend unavailable | Playwright interrupted health requests. Settings showed Disconnected and offered retry |
| Database unavailable | The local test-profile backend returned 503, NOT_READY, application UP and database UNKNOWN. MockMvc moved from database DOWN and 503 to UP and 200 |
| Request timeout | Axios timed out against an isolated stalled HTTP server. The query policy allowed at most one transient retry |
| Invalid API response | Playwright supplied a malformed health payload. Zod rejected it and a subsequent real response succeeded |
| Backend recovery | Playwright released the interruption and retried. Focus state and existing rewards survived a subsequent outage |
| Incorrect API configuration | Zod rejected malformed URLs, unsupported protocols, embedded credentials and query parameters |
| Unauthorized origin | Newman received 403 with no approval header for an unlisted origin. The approved browser origin reached Spring Boot |

## Environment and limits

- The executable JAR was exercised on port 8081 with `dev,test` profiles. The test profile bypassed datasource configuration, so the run establishes transport and failure-path evidence only. The MySQL service and migrations were left intact.
- Chrome used the diagnostics-enabled Vite dev server on 5183 and the production preview on 4173. The alternate development port kept the existing Vite server on 5173 alive. A true diagnostics flag at production build time still left the route unavailable.
- The Maven Wrapper could not initialize in this Windows session. Installed Maven 3.9.6 completed verification after resolving packaging dependencies. Newman recognized Actuator vendor JSON and verified its response omitted component details.
- Frontend npm audit reported zero vulnerabilities. Chrome recorded only GET requests without bodies to Spring Boot. Dependency directories, build outputs and credentials are excluded from Git.
- Step 8 changed backend API, security and readiness code, frontend API and diagnostics modules, tests, environment templates, documentation and Postman files. Step 8 adds 19 files and modifies 29 relative to the preserved Step 7 index.

For the account-flow verification, Vite used `localhost:5183`, Spring Boot ran the full `dev` profile on `localhost:8081`, and MySQL used an isolated local instance on port `3308`. Both Flyway migrations applied and HTTP readiness returned `200`. Browser checks covered the private-route guard, registration, onboarding, timetable approval and discard, a saved game score, browsing and profile preferences, logout, and sign-in. The regular MySQL service was outside this verification.
