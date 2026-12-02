# API security

Spring Security permits GET on application and Actuator health. System information and readiness require the Spring `dev` profile with `prod` inactive. The default policy denies the remaining requests. CSRF stays enabled. The public Actuator payload contains only summary status.

`CORS_ALLOWED_ORIGINS` accepts a comma-separated list of explicit HTTP(S) origins. The development default is `http://localhost:5173`. The production profile defaults to an empty list. Cross-origin application access allows GET and OPTIONS, with Accept, Content-Type and X-Request-ID. It exposes the correlation header and uses anonymous requests. Authentication and authenticated write methods require a future policy review. CORS governs browser access and does not authenticate callers.

The request filter validates accepted IDs, generates missing or invalid IDs, and clears SLF4J MDC after handling. Logs record correlation, method, an approved route label, status and duration. Query strings, raw unknown paths, messages containing SQL internals and request bodies stay out of the application request log. The exception envelope carries stable codes and public messages.

Database credentials belong to backend process configuration. The runtime and migration accounts are separate. The diagnostics route requires a Vite development build and the explicit diagnostics flag. The response viewer renders validated public fields and normalized error metadata. Prototype information stays in browser memory.
