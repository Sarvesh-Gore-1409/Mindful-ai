# MindfulStep AI — Backend Service

## 1. Overview & Technology Stack
The MindfulStep AI backend is a **modular monolithic** Java service built with **Spring Boot `4.1.3`**, **Java 17** bytecode target (`maven.compiler.release=17`), and **Maven Wrapper (`3.10.2`)**.

* **Core:** Spring Boot WebMVC, Validation, Actuator
* **Security:** Spring Security (restrictive foundation; JWT planned for Phase 2)
* **Persistence (Step 5+):** Spring Data JPA, Hibernate, MySQL Connector/J, Flyway
* **Testing:** Spring Boot Starter Test, WebMVC Test, Security Test

---

## 2. Package Architecture (`com.mindfulstep.backend`)

* `config/` — `SecurityConfig`, `CorsConfig`
* `common/controller/` — `HealthController`
* `common/dto/` — `ApiResponse<T>`
* `exception/` — `GlobalExceptionHandler`
* **Planned Feature Modules (Phase 2+):** `auth`, `user`, `onboarding`, `activity`, `detox`, `gamification`, `career`, `roadmap`, `chatbot`, `productivity`, `analytics`, `consent`, `admin`, `integration`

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
See [backend/.env.example](.env.example) and root [.env.example](../.env.example).

> **Important:** Spring Boot does **not** automatically load `.env` files. Supply environment variables via PowerShell (`$env:...`), Eclipse/IntelliJ run configurations, or an explicit env loader.

---

## 5. Local Startup, Testing & Packaging

```powershell
cd "D:\Mindful AI\MindfulStep-AI\backend"

# Run automated tests
.\mvnw.cmd clean test

# Run full verification & package JAR
.\mvnw.cmd clean verify

# Start backend in bootstrap profile (port 8080)
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=bootstrap"

# Run packaged JAR
java -jar target/backend-0.1.0-SNAPSHOT.jar --spring.profiles.active=bootstrap
```

---

## 6. Implemented Endpoints (Step 4)

* `GET /api/v1/health` — Returns `ApiResponse` with service status (`200 OK`). Does **not** verify MySQL or FastAPI connectivity yet.
* `GET /actuator/health` — Returns `{"status":"UP"}` (`200 OK`).
* All other endpoints (including `/actuator/env`, `/api/v1/private`) return `403 Forbidden`.

### Security & CORS Summary
* HTTP Basic, form login, and logout are disabled.
* An explicit empty `UserDetailsService` prevents Spring Boot from generating a default user/password while keeping the `SecurityFilterChain` active.
* CORS allows `GET` and `OPTIONS` from `app.frontend.url` (default `http://localhost:5173`) on `/api/**`.

---

## 7. IDE Setup (Eclipse / IntelliJ IDEA)
* **Eclipse:** *File -> Import -> Maven -> Existing Maven Projects* -> select `backend/`. Set Installed JRE to JDK 21/17 with compiler compliance `17`, and run `BackendApplication` with `-Dspring.profiles.active=bootstrap`.
* **IntelliJ IDEA:** Open `backend/pom.xml`, set Project SDK & language level to `17`, Maven importer/runner to `17`, Main class `BackendApplication`, working directory `backend/`, active profile `bootstrap`.

---

## 8. Troubleshooting & Current Limitations
* **Port `8080` in use:** Check `Get-NetTCPConnection -LocalPort 8080`.
* **Java version mismatch:** Ensure `JAVA_HOME` points to JDK 17+ (`pom.xml` compiles with `--release 17`).
* **Current Limitations:** Database auto-configuration is excluded in `bootstrap` and `test` profiles; JWT auth, MySQL integration, and business modules are not yet implemented.
