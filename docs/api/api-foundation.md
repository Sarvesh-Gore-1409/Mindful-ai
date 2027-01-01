# Versioned REST API foundation

| Method and path                | Purpose                                     | Availability     | Outcomes                                                       |
| ------------------------------ | ------------------------------------------- | ---------------- | -------------------------------------------------------------- |
| GET `/api/v1/health`           | Application liveness and version            | Public           | 200                                                            |
| GET `/api/v1/system/info`      | Configured application name and API version | Development only | 200, 403 outside development                                   |
| GET `/api/v1/system/readiness` | Application and database readiness          | Development only | 200 ready, 503 dependency unavailable, 403 outside development |
| GET `/actuator/health`         | Native Spring Boot health summary           | Public           | 200 up, 503 down or out of service                             |

Send `Accept: application/json`. A caller may send `X-Request-ID`, using 1–64 characters with an alphanumeric first character and alphanumeric, dash, dot or underscore thereafter. The response returns the accepted or generated ID. The allowed browser origin can read the header. JSON request bodies are unnecessary for these operations.

Application liveness returns the established `application`, `service`, `status`, and `version` fields in `data`. System information returns `applicationName`, `apiVersion`, and `status: AVAILABLE`. Actuator returns its native summary, for example `{"status":"UP"}`.

Example readiness success:

```json
{
  "success": true,
  "message": "Application is ready",
  "data": { "application": "UP", "database": "UP", "status": "READY" },
  "timestamp": "2026-12-01T12:00:00Z",
  "requestId": "example-id"
}
```

Example readiness failure with HTTP 503:

```json
{
  "success": false,
  "message": "Application is temporarily unavailable",
  "data": { "application": "UP", "database": "DOWN", "status": "NOT_READY" },
  "timestamp": "2026-12-01T12:00:00Z",
  "requestId": "example-id",
  "errorCode": "DATABASE_UNAVAILABLE"
}
```

`UNKNOWN` indicates the datasource was unconfigured. Other errors carry a stable code and usually `data: null`. Validation may return field errors. Spring MVC handles 400, 404, 405, 409, 500 and 503 where applicable. Requests that reach the deny-by-default security policy return a JSON 403, including unknown paths and unauthorized writes. Rejected CORS requests are handled by Spring's CORS filter.

## AI service diagnostics

`GET /api/v1/ai/status` and `GET /api/v1/ai/info` give development diagnostics access to FastAPI health and metadata through Spring Boot. Both use the standard JSON envelope. See the [AI integration guide](ai-service-integration.md) for configuration and error codes.

## Mochi live chat

`POST /api/v1/ai/chat` uses the Spring Boot session and CSRF token. See the [Mochi API and setup](mochi-gemini.md) for authorized context, saved conversations, and Gemini configuration.

## Browser extension account linking

The web session approves pairing with CSRF protection. The extension exchanges a verifier-bound code for a revocable activity credential. See the [extension API](browser-extension.md).

## Educational resources

Spring Boot provides authenticated video and course recommendations, a saved library, and confirmed timetable attachments. See the [educational resources API](educational-resources.md) for configuration, quota handling, and fallback behavior.

## Career guidance and learning roadmaps

The signed-in career and roadmap routes use the same session. See the [career guidance API](career-guidance.md) for questionnaire inputs, goal confirmation, roadmap generation, progress updates, and the rule-based fallback.

## Password recovery

Both routes are public and require the usual session-backed CSRF token. First call `GET /api/v1/auth/csrf`, keep the session cookie, and send the returned token in `X-CSRF-TOKEN` with the JSON request. Browser requests use the configured origin allowlist and credentials.

| Method and path                     | JSON body                                                   | Outcomes                                                                                                                                                                 |
| ----------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| POST `/api/v1/auth/forgot-password` | `{"email":"user@example.test"}`                             | `202` with the same message for existing, unknown and throttled addresses; `400` for invalid input; `503 RECOVERY_UNAVAILABLE` when recovery email is unconfigured.      |
| POST `/api/v1/auth/reset-password`  | `{"token":"<token from link>","password":"<new password>"}` | `200` when changed; `400 RESET_LINK_INVALID` for an invalid, expired or used token; `400` for a password outside policy; `429 RESET_RATE_LIMITED` for too many attempts. |

Reset links use the configured frontend URL with the token in a URL fragment. The token expires in 15 minutes. The password follows the existing registration minimum of 12 characters and BCrypt limit of 72 UTF-8 bytes. A successful reset consumes the token, invalidates the account’s other outstanding reset links and revokes its earlier sessions. Sign in again with the new password. The `202` response acknowledges the request. Delivery happens asynchronously. See [password recovery setup](../security/password-recovery.md).

Use the [Postman collection](postman/MindfulStep-AI-Foundation.postman_collection.json) and [local environment](postman/MindfulStep-AI-Local.postman_environment.json) to check the four endpoints, two restricted requests and both CORS cases. The collection expects HTTP 200 for readiness by default. Use the `readinessStatus=503` override only when checking outage behavior.
