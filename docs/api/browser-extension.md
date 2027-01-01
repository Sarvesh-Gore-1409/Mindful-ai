# Browser extension API

MindfulStep uses its existing session for web approval. The extension uses a separate opaque `activity:sync` bearer token. Neither pairing nor activity endpoints accept a user's password from the extension.

| API | Authorization and behavior |
| --- | --- |
| POST `/api/v1/auth/extension/pair` | Web session plus CSRF, with `accountEmail` and a base64url SHA-256 `challenge`. Returns the one-time code and five-minute expiration. |
| POST `/api/v1/extension/exchange` | Takes the `code` and its original `verifier`. Consumes the code once and returns the token, scope, and expiration. |
| GET `/api/v1/extension/session` | Takes the bearer token and returns the active scope and expiration. |
| DELETE `/api/v1/extension/session` | Takes the bearer token and revokes that connection. |
| POST `/api/v1/auth/extension/revoke` | Web session plus CSRF and matching `accountEmail`. Revokes all linked devices and outstanding codes for that account. |
| GET `/api/v1/activity/consent` | Extension bearer token. Returns the server's consent, pause, and exclusion state so the worker can honor web dashboard changes. |

Flyway V11 stores SHA-256 hashes of pairing codes and tokens in MySQL. Tokens expire after 30 days and become invalid when the account's authentication version changes. The extension scope does not authorize regular web account APIs.

## Step 11 synchronization and analytics

The extension sends `POST /api/v1/activity/sync` with its scoped bearer token and `{ "events": ActivityEvent[] }`. A batch holds 1–100 events. Each event contains `eventId` (UUID), `domain`, `category`, UTC ISO 8601 `startedAt` and `endedAt`, and `activeMilliseconds`. Only a normalized hostname is accepted; URLs, paths, queries, page text, and credentials are not stored.

Before sending the first event, and whenever monitoring, pause, or exclusions change, the extension calls `PATCH /api/v1/activity/consent` with `{ consentGranted, trackingPaused, excludedDomains }`. This bearer-protected API persists the user's explicit extension choice in `user_consent`. Sync is rejected when consent is missing, paused, or withdrawn. Exclusions apply to a domain and its subdomains. Event IDs are unique per account; the receipt contains `acceptedEventIds`, `duplicateEventIds`, and `discardedEventIds`. The extension acknowledges all three outcomes and retries unacknowledged events with backoff.

Flyway V12 adds exact session timestamps, millisecond duration, consent-window timestamps, and the account-scoped `website_category` table to the existing normalized `browser_activity` and `user_consent` tables. No duplicate activity tables are created. Sessions are limited to 45 seconds, checked against consent and deletion timestamps, and clipped for overlap when aggregates are calculated. Customized categories are saved through `PATCH /api/v1/activity/categories` (signed-in web session) or the extension-scoped `/api/v1/activity/extension-categories` route.

Signed-in browser sessions can read `GET /api/v1/activity/daily?date=YYYY-MM-DD&timezone=Area/City`, `GET /api/v1/activity/weekly?startDate=YYYY-MM-DD&timezone=Area/City`, `GET /api/v1/activity/monthly?month=YYYY-MM&timezone=Area/City`, and `GET /api/v1/activity/top-websites`. `DELETE /api/v1/activity/history` removes measured extension sessions without deleting manually entered phone usage. Reports expose only aggregates and top domains. Mochi receives weekly aggregate minutes only when the user has enabled **Share approved context with the AI assistant**; raw domains or session history are never sent to Gemini.

See [installation and privacy controls](../../browser-extension/README.md).
