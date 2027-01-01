# Frontend and backend integration

```mermaid
flowchart LR
    Settings["Dashboard settings"] --> Query["TanStack Query"]
    Diagnostics["Opt-in development diagnostics"] --> Query
    Query --> Axios["Axios and Zod"]
    Axios --> Security["Spring Security, CORS and request correlation"]
    Security --> Liveness["Application health"]
    Security --> Readiness["Development readiness"]
    Readiness --> Pool["HikariCP and short read-only query"]
    Pool --> MySQL["MySQL"]
    Flyway["Flyway migration account"] --> MySQL
    Prototype["Focus, rewards, onboarding and assistant"] --> Local["Local React and Zustand state"]
```

```mermaid
sequenceDiagram
    actor User
    participant React
    participant Spring
    participant MySQL
    User->>React: Check database readiness
    React->>Spring: GET /api/v1/system/readiness, X-Request-ID
    Spring->>MySQL: SELECT 1 through HikariCP
    alt Query succeeds
        MySQL-->>Spring: 1
        Spring-->>React: 200 READY with request ID
    else Database unavailable
        Spring-->>React: 503 NOT_READY with request ID
    end
    React->>React: Validate body with Zod and update the query result
    React-->>User: Display readiness, response status and request timing
```

Axios uses one HTTP(S) base URL, request timeout, JSON accept header and cancellation through `AbortSignal`. Connection checks attach a random request identifier when the browser supports it. Spring generates one when needed. Zod checks the envelope, UTC timestamp, response data and matching header when exposed. Readiness uses a validated 503 for dependency failure. Axios normalizes network, timeout, cancellation and HTTP errors using controlled messages.

TanStack Query owns live health, readiness and system metadata. It uses a 60-second stale time and 5-minute cache, with at most one retry for transient network and gateway failures. Diagnostics use manual checks and the Settings panel checks on entry. Prototype interactions continue in Zustand and local React state. Quiz answers, chats, usage previews and demonstration rewards stay local. Future authenticated business APIs require their own authorization and validated persistence contracts.

## Local startup

1. Verify `MySQL80` and TCP port 3306. Use an interactive MySQL password prompt or your approved local credential source. Confirm the runtime account and its grants with read-only SQL.
2. Set `SPRING_PROFILES_ACTIVE=dev`, the datasource environment variables and the separate Flyway account variables from `backend/.env.example` in the backend terminal. Spring reads process environment variables. An example file alone does not export them.
3. From `backend`, run `.\mvnw.cmd spring-boot:run` or `mvn.cmd spring-boot:run` with installed Maven if the wrapper is unavailable.
4. Request `http://localhost:8080/api/v1/health` and `http://localhost:8080/api/v1/system/readiness`. Confirm liveness and readiness independently.
5. Copy `frontend/.env.example` to ignored `frontend/.env.local` and set `VITE_ENABLE_INTEGRATION_DIAGNOSTICS=true` for local diagnostics. Set the configured backend API URL. All Vite-prefixed settings are public.
6. From `frontend`, run `npm.cmd run dev`. Open `http://localhost:5173/dev/integration` and select **Run All Connectivity Checks**.
7. Run the Postman collection and review the browser's requests. For a local production preview, explicitly allow `http://localhost:4173` in the development backend's CORS setting when needed.

The readiness probe borrows a pooled connection, closes the statement and result set, and returns the connection through Spring JDBC. The default development connection acquisition budget is three seconds and the query timeout is two seconds. Flyway owns schema changes and uses its separate account. Hibernate validates the schema.
