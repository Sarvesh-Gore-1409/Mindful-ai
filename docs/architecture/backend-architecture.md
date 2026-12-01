# Backend Architecture — MindfulStep AI

## 1. Modular Monolithic Design
The backend (`com.mindfulstep.backend`) is structured as a **package-by-feature modular monolith**. Each business domain owns its controller, service, repository, entity, DTOs, mappers, validation, and feature-specific exceptions, keeping clear module boundaries without premature microservice overhead.

```mermaid
flowchart TB
    Client["React Frontend / Chrome Extension"] -->|"HTTPS / REST"| Filter["Spring Security FilterChain + CORS"]
    Filter --> Controller["REST Controllers (/api/v1/...)"]
    Controller --> Service["Service Layer (@Transactional)"]
    Service --> Repo["Spring Data JPA Repositories"]
    Repo --> MySQL[("MySQL 8 (mindfulstep_db)")]
    Service --> Integration["integration/ REST Client"]
    Integration --> FastAPI["Python FastAPI AI Service (:8000)"]
    Advice["GlobalExceptionHandler (@RestControllerAdvice)"] -.-> Controller
```

---

## 2. Layer Responsibilities

* **Controllers (`*/controller`):** Request/response mapping, Bean Validation (`@Valid`), HTTP status codes, and wrapping business responses in `ApiResponse<T>`.
* **Services (`*/service`):** Business rules, transaction boundaries, and orchestration across repositories or `integration/` clients (using constructor-based dependency injection).
* **Repositories (`*/repository`):** Spring Data JPA interfaces with parameterized queries.
* **DTOs vs. Entities:** Entities are never exposed directly in API responses; immutable Java 17 `record` DTOs define API contracts.
* **Security Filter Chain (`config/SecurityConfig`):** Currently permits only `GET /api/v1/health` and `GET /actuator/health` and denies all other requests (`anyRequest().denyAll()`). JWT stateless auth and RBAC will be added in Phase 2.
* **Exception Handling (`exception/GlobalExceptionHandler`):** Centralizes validation (`400`), unreadable JSON (`400`), 404/405 preservation, and `500` handling without leaking stack traces or credentials.
* **API Versioning:** All application endpoints are versioned under `/api/v1/...`.

---

## 3. Implementation Status

* **Implemented (Phase 1, Step 4):** `BackendApplication`, `SecurityConfig`, `CorsConfig`, `ApiResponse`, `HealthController`, `GlobalExceptionHandler`, multi-profile configuration (`bootstrap`, `dev`, `test`, `prod`), and MockMvc integration tests.
* **Planned (Step 5 & Phase 2+):** MySQL + Flyway `V1__...` migrations (`dev` profile), JWT authentication, `integration/` client for FastAPI (`:8000`), and all 13 business feature modules.
