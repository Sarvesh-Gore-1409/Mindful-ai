# AI service integration

React calls Spring Boot, and Spring Boot calls FastAPI. Spring Boot manages user authentication, authorization, and MySQL. FastAPI responds with health and service metadata. The [Mochi live chat guide](mochi-gemini.md) covers the separate Gemini generation endpoint.

## Local configuration

Set the same randomly generated `AI_SERVICE_API_KEY` in the process environments for Spring Boot and FastAPI. FastAPI can also read its local `.env`. The checked-in examples leave the key blank. Keep the key and upstream URL out of React and all `VITE_*` variables.

| Spring Boot setting             | Default                 | Purpose                                                                   |
| ------------------------------- | ----------------------- | ------------------------------------------------------------------------- |
| `AI_SERVICE_BASE_URL`           | `http://127.0.0.1:8000` | FastAPI origin. Use HTTPS if the call leaves the local machine.           |
| `AI_SERVICE_CONNECT_TIMEOUT_MS` | `3000`                  | Maximum wait to establish the upstream connection.                        |
| `AI_SERVICE_READ_TIMEOUT_MS`    | `15000`                 | Upstream socket read timeout.                                             |
| `AI_SERVICE_ENABLED`            | `true`                  | Enables diagnostics when the rest of the server configuration is present. |
| `AI_SERVICE_API_KEY`            | Empty                   | Shared secret sent only to FastAPI in `X-AI-Service-Key`.                 |

1. Start FastAPI on loopback using the [AI service README](../../ai-service/README.md).
2. Start Spring Boot using its [development setup](../../backend/README.md).
3. Set `VITE_ENABLE_INTEGRATION_DIAGNOSTICS=true` and open `/dev/integration` in the React development build. Select **Check AI Service**. Keep `VITE_API_TIMEOUT_MS` above the combined backend timeouts if you raise either of them.

## API contract

| Spring Boot endpoint    | FastAPI request      | Successful response data                                        |
| ----------------------- | -------------------- | --------------------------------------------------------------- |
| `GET /api/v1/ai/status` | `GET /api/v1/health` | `application`, `service`, `status`, `version`                   |
| `GET /api/v1/ai/info`   | `GET /api/v1/info`   | `serviceName`, `version`, `environment`, `apiVersion`, `status` |

Both Spring Boot endpoints use the same development-only access policy as the existing system diagnostics. Other profiles return HTTP 403. FastAPI denies missing and incorrect keys with HTTP 401 and denies calls if its own key is unconfigured. Its interactive development docs support the internal key header. [FastAPI security reference](https://fastapi.tiangolo.com/reference/security/).

Spring Boot validates the upstream HTTP status, JSON media type, response size, correlation ID, timestamp, envelope, and required data fields. It returns only the fields listed above. It uses a Spring `RestClient` with separate connect and read timeouts, and blocks redirects. [Spring REST client reference](https://docs.spring.io/spring-framework/reference/integration/rest-clients.html).

| Spring Boot response | Error code                    | Meaning                                                     |
| -------------------- | ----------------------------- | ----------------------------------------------------------- |
| 503                  | `AI_SERVICE_DISABLED`         | Integration is disabled.                                    |
| 503                  | `AI_SERVICE_NOT_CONFIGURED`   | Spring Boot has missing or invalid internal configuration.  |
| 503                  | `AI_SERVICE_UNAVAILABLE`      | FastAPI cannot be reached or reports a server failure.      |
| 504                  | `AI_SERVICE_TIMEOUT`          | The connection or upstream read reached its timeout.        |
| 502                  | `AI_SERVICE_AUTH_REJECTED`    | FastAPI rejected Spring Boot’s credentials.                 |
| 502                  | `AI_SERVICE_INVALID_RESPONSE` | The upstream response does not match the expected contract. |

Each response uses the standard Spring Boot envelope and request correlation header. Structured integration logs record the operation, result, and duration. FastAPI availability is checked separately from Spring Boot liveness and database readiness.
