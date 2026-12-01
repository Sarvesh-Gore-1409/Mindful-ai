# Architecture Decision Records (ADR)

## ADR-001: Monorepo Architecture
* **Decision:** Store `frontend/`, `backend/`, `ai-service/`, `browser-extension/`, `database/`, and `docs/` in a single Git repository.
* **Rationale:** Enables synchronized API contract updates, unified documentation, and simpler local onboarding for a multi-runtime project.
* **Trade-offs:** Requires disciplined `.gitignore` and CI path filtering as the codebase grows.

## ADR-002: Modular Monolithic Spring Boot Backend
* **Decision:** Structure `backend/` as a package-by-feature modular monolith under `com.mindfulstep.backend`.
* **Rationale:** Enforces clean domain boundaries (`auth`, `activity`, `detox`, `gamification`, `career`, etc.) without distributed-system latency, deployment complexity, or eventual-consistency overhead.
* **Trade-offs:** Requires discipline to avoid tight cross-package coupling; individual modules can be extracted later if needed.

## ADR-003: Separate Python FastAPI AI/ML Service
* **Decision:** Isolate Scikit-learn pipelines and Gemini integration in an independent `ai-service/` running on FastAPI.
* **Rationale:** Leverages Python's native ML ecosystem cleanly without forcing JVM-Python bridges.
* **Trade-offs:** Adds one extra local/deployed process (`:8000`) and requires HTTP contract maintenance with Spring Boot.

## ADR-004: REST-Based Communication
* **Decision:** Use REST/JSON across Frontend <-> Backend, Extension <-> Backend, and Backend <-> AI Service.
* **Rationale:** Universal tooling support (Postman, browser `fetch`, Spring `RestClient`/`WebClient`, FastAPI), simple debugging, and clear OpenAPI documentation.
* **Trade-offs:** Higher overhead than gRPC for high-throughput binary streams (not a bottleneck for this workload).

## ADR-005: MySQL Relational Database
* **Decision:** Use MySQL 8.x with Spring Data JPA and Hibernate as the primary data store.
* **Rationale:** Strong ACID guarantees for user accounts, consent logs, XP/streaks, activity summaries, and structured roadmaps.
* **Trade-offs:** Less flexible than NoSQL for unstructured logs, mitigated by normalized schemas and JSON columns where appropriate.

## ADR-006: Flyway Database Migrations
* **Decision:** Store authoritative schema migrations in `backend/src/main/resources/db/migration/`.
* **Rationale:** Guarantees repeatable, versioned schema evolution across local and production environments.
* **Trade-offs:** Requires strict immutability of already-applied migration files.

## ADR-007: Chrome Manifest V3 Extension
* **Decision:** Build the browser extension on Chrome Manifest V3 (`service-worker.js`).
* **Rationale:** Required by modern Chrome Web Store policies; enforces stricter security and event-driven background execution.
* **Trade-offs:** Service workers are ephemeral, requiring `chrome.storage` persistence for in-flight aggregation state.

## ADR-008: Server-Side Gemini Integration
* **Decision:** Keep Gemini API keys and calls strictly inside `ai-service/`.
* **Rationale:** Prevents API key exposure in client bundles or browser extensions and centralizes rate limiting, prompt safety, and logging.
* **Trade-offs:** Slightly higher latency compared to direct client calls, which is acceptable for career guidance and chat.

## ADR-009: Consent-First Activity Monitoring
* **Decision:** Disable browsing telemetry by default; collect only domain-level active-tab/idle metrics after explicit user consent.
* **Rationale:** Protects user privacy, aligns with data-minimization principles, and builds user trust.
* **Trade-offs:** Analytics and detox models must gracefully handle users who opt out of extension tracking.
