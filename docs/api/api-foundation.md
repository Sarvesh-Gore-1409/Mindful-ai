# Versioned REST API foundation

| Method and path | Purpose | Availability | Outcomes |
| --- | --- | --- | --- |
| GET `/api/v1/health` | Application liveness and version | Public | 200 |
| GET `/api/v1/system/info` | Configured application name and API version | Development only | 200, 403 outside development |
| GET `/api/v1/system/readiness` | Application and database readiness | Development only | 200 ready, 503 dependency unavailable, 403 outside development |
| GET `/actuator/health` | Native Spring Boot health summary | Public | 200 up, 503 down or out of service |

Send `Accept: application/json`. A caller may send `X-Request-ID`, using 1–64 characters with an alphanumeric first character and alphanumeric, dash, dot or underscore thereafter. The response returns the accepted or generated ID. The allowed browser origin can read the header. JSON request bodies are unnecessary for these operations.

Application liveness returns the established `application`, `service`, `status`, and `version` fields in `data`. System information returns `applicationName`, `apiVersion`, and `status: AVAILABLE`. Actuator returns its native summary, for example `{"status":"UP"}`.

Example readiness success:

```json
{
  "success": true,
  "message": "Application is ready",
  "data": {"application":"UP","database":"UP","status":"READY"},
  "timestamp": "2026-12-01T12:00:00Z",
  "requestId": "example-id"
}
```

Example readiness failure with HTTP 503:

```json
{
  "success": false,
  "message": "Application is temporarily unavailable",
  "data": {"application":"UP","database":"DOWN","status":"NOT_READY"},
  "timestamp": "2026-12-01T12:00:00Z",
  "requestId": "example-id",
  "errorCode": "DATABASE_UNAVAILABLE"
}
```

`UNKNOWN` indicates the datasource was unconfigured. Other errors carry a stable code and usually `data: null`. Validation may return field errors. Spring MVC handles 400, 404, 405, 409, 500 and 503 where applicable. Requests that reach the deny-by-default security policy return a JSON 403, including unknown paths and unauthorized writes. Rejected CORS requests are handled by Spring's CORS filter.

Use the [Postman collection](postman/MindfulStep-AI-Foundation.postman_collection.json) and [local environment](postman/MindfulStep-AI-Local.postman_environment.json) to check the four endpoints, two restricted requests and both CORS cases. The collection expects HTTP 200 for readiness by default. Use the `readinessStatus=503` override only when checking outage behavior.
