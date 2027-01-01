# MindfulStep AI — Backend Service

## 1. Overview & Technology Stack
The MindfulStep AI backend is a **modular monolithic** Java service built with **Spring Boot `4.1.3`**, **Java 17** bytecode target (`maven.compiler.release=17`), and **Maven Wrapper (`3.10.2`)**.

* **Core:** Spring Boot WebMVC, Validation, Actuator
* **Security:** Spring Security, BCrypt password hashing, cookie-based sessions, CSRF protection and origin allowlisting
* **Persistence (Step 5+):** Spring Data JPA, Hibernate, MySQL Connector/J, Flyway
* **Testing:** Spring Boot Starter Test, WebMVC Test, Security Test

---

## 2. Package Architecture (`com.mindfulstep.backend`)

* `config/` — `SecurityConfig`, `CorsConfig`
* `account/` — registration, sign-in, logout and saved dashboard preferences
* `common/controller/` — `HealthController`, `SystemController`
* `common/dto/` — `ApiResponse<T>`
* `exception/` — `GlobalExceptionHandler`
* **Planned Feature Modules (Phase 2+):** `activity`, `detox`, `gamification`, `career`, `roadmap`, `chatbot`, `productivity`, `analytics`, `consent`, `admin`, `integration`

---

## 3. Application Profiles

| Profile | Purpose | Database Auto-Config |
| :--- | :--- | :--- |
| `bootstrap` | Initial startup without DB (Step 4) | Excluded (`flyway.enabled=false`) |
| `dev` | Local MySQL + Flyway development (Step 5+) | Enabled (`ddl-auto=validate`) |
| `test` | Automated unit/MockMvc tests without DB | Excluded (`flyway.enabled=false`) |
| `prod` | Production template (requires env vars) | Enabled (`ddl-auto=validate`) |

---

## 4. Environment Variables
Set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `DB_MIGRATION_USERNAME` and `DB_MIGRATION_PASSWORD` using the runtime and Flyway accounts you set up in [database/README.md](../database/README.md). `DB_URL` defaults to `jdbc:mysql://localhost:3306/mindfulstep_db` in `dev`. Flyway applies `V2__create_user_accounts.sql` when the dev server starts. See [backend/.env.example](.env.example) and root [.env.example](../.env.example).

> **Important:** Spring Boot does **not** automatically load `.env` files. Supply environment variables via PowerShell (`$env:...`), Eclipse/IntelliJ run configurations, or an explicit env loader.

---

## 5. Local Startup, Testing & Packaging

```powershell
cd "D:\Mindful AI\MindfulStep-AI\backend"

# Run automated tests
.\mvnw.cmd clean test

# Run full verification & package JAR
.\mvnw.cmd clean verify

# Start the complete dev stack after supplying the database environment variables
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"

# Run packaged JAR
java -jar target/backend-0.1.0-SNAPSHOT.jar --spring.profiles.active=dev
```

---

## 6. Implemented Endpoints

* `GET /api/v1/health` returns application liveness with a request ID.
* `GET /actuator/health` returns native Spring Boot summary health.
* `GET /api/v1/system/info` and `GET /api/v1/system/readiness` require the development profile. Readiness returns `503` when the database is unavailable.
* `GET /api/v1/auth/status` reports whether MySQL account storage is available. `GET /api/v1/auth/csrf` initializes the request token for account writes.
* `POST /api/v1/auth/register` and `POST /api/v1/auth/login` establish an authenticated session. `GET /api/v1/auth/me`, `PUT /api/v1/auth/workspace/{section}` and `POST /api/v1/auth/logout` require that session.
* `GET /api/v1/ai/status` and `GET /api/v1/ai/info` expose FastAPI health and metadata to development diagnostics. Set the same `AI_SERVICE_API_KEY` on both servers. See the [AI integration guide](../docs/api/ai-service-integration.md).
* `POST /api/v1/ai/chat` uses the existing account session and CSRF token to authorize live Mochi generation. See the [Mochi API and setup](../docs/api/mochi-gemini.md).
* Authenticated career recommendations, career confirmation, roadmap generation, and concept progress use the [career guidance API](../docs/api/career-guidance.md).
* Signed-in video recommendations, curated courses, bookmarks, and timetable attachments use the [educational resources API](../docs/api/educational-resources.md).
* Browser extension pairing and revocation use scoped credentials. See the [extension API](../docs/api/browser-extension.md).
* Browser activity uses the extension-scoped `POST /api/v1/activity/sync` endpoint plus authenticated daily, weekly, monthly, top-domain, category, and deletion routes. Measured browser rows remain separate from manual phone usage. See the [activity API and consent contract](../docs/api/browser-extension.md).
* The default policy denies the remaining endpoints. See the [API foundation](../docs/api/api-foundation.md) and [local integration guide](../docs/architecture/frontend-backend-integration.md).

### Security & CORS Summary
* The account API rotates the session on sign-in and invalidates it on logout. Session cookies are HttpOnly, SameSite=Lax and Secure in the `prod` profile. The frontend sends the CSRF header for account writes.
* An explicit empty `UserDetailsService` prevents Spring Boot from generating a default user/password while keeping the `SecurityFilterChain` active.
* Credentialed CORS is limited to `/api/v1/auth/**` and the explicit `CORS_ALLOWED_ORIGINS` allowlist. The local default is `http://localhost:5173`. For HTTPS deployment, use the same site for the frontend and API so the browser can send the session cookie.

---

## 7. IDE Setup (Eclipse / IntelliJ IDEA)
* **Eclipse:** *File -> Import -> Maven -> Existing Maven Projects* -> select `backend/`. Set Installed JRE to JDK 21/17 with compiler compliance `17`, and run `BackendApplication` with `-Dspring.profiles.active=bootstrap`.
* **IntelliJ IDEA:** Open `backend/pom.xml`, set Project SDK & language level to `17`, Maven importer/runner to `17`, Main class `BackendApplication`, working directory `backend/`, active profile `bootstrap`.

---

## 8. Troubleshooting & Current Limitations
* **Port `8080` in use:** Check `Get-NetTCPConnection -LocalPort 8080`.
* **Java version mismatch:** Ensure `JAVA_HOME` points to JDK 17+ (`pom.xml` compiles with `--release 17`).
* The `bootstrap` and `test` profiles support the guest demo. Password recovery runs with a database-backed account profile and requires SMTP for email delivery. See the [password recovery setup](../docs/security/password-recovery.md). The companion uses scripted guidance, and browser tracking requires a connected consent-based extension.

## First administrator

New accounts start with the `USER` role. After applying the migrations, a database operator can promote an existing account using its verified numeric ID. Run this as the database operator, then sign in again and open `/admin`.

```sql
UPDATE user_account
SET account_role = 'ADMIN', auth_version = auth_version + 1
WHERE id = ? AND is_active = 1 AND account_role = 'USER';
```

Replace the placeholder using a bound SQL parameter. The admin page can activate and deactivate regular accounts and displays platform totals. Status changes are recorded in `admin_action_audit`.
