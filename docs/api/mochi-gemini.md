# Mochi live chat

Mochi uses React → Spring Boot → FastAPI → Gemini. Signed-in Gen Z users can enable **Use live Gemini replies** beside the composer. Guided chat is the default and remains available to guests and when live mode times out, reaches quota, or is unavailable.

## Server configuration

Install `ai-service/requirements.txt` in the FastAPI environment. The project uses the official `google-genai` Python SDK. See the [Google Gen AI SDK](https://googleapis.github.io/python-genai/) and [Gemini 3.5 Flash-Lite model details](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite).

| FastAPI setting            | Default                 | Purpose                                                                               |
| -------------------------- | ----------------------- | ------------------------------------------------------------------------------------- |
| `GEMINI_ENABLED`           | `false`                 | Set to `true` to enable external generation.                                          |
| `GEMINI_API_KEY`           | Empty                   | Set the provider key only in the FastAPI process environment or its ignored `.env`.   |
| `GEMINI_MODEL`             | `gemini-3.5-flash-lite` | Select a supported text model with structured output and a compatible thinking level. |
| `GEMINI_TIMEOUT_SECONDS`   | `12`                    | Provider deadline in seconds. Google requires at least 10 seconds.                    |
| `GEMINI_MAX_OUTPUT_TOKENS` | `512`                   | Provider output budget.                                                               |

Use the same `AI_SERVICE_API_KEY` in Spring Boot and FastAPI. Spring Boot allows 15 seconds by default for the upstream response, and the browser allows at least 20 seconds for live generation. If you raise the provider deadline, update `AI_SERVICE_READ_TIMEOUT_MS` and `VITE_API_TIMEOUT_MS` to leave time for each service to respond. See the [internal service setup](ai-service-integration.md).

## Request and response contract

| Method and route                   | Caller                    | Purpose                                                                                                                                                                                                                                                    |
| ---------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST `/api/v1/ai/chat`             | Signed-in React session   | Generate one advisory reply. Send the session CSRF token and JSON with `message`, `accountEmail` for session consistency, and optional `conversationId`. The authenticated principal determines the account. A supplied conversation ID must belong to it. |
| POST `/api/v1/chat/generate`       | Authenticated Spring Boot | Internal generation. Requires `X-AI-Service-Key`. Accepts a message, up to eight turns, and optional selected profile context.                                                                                                                             |
| GET `/api/v1/auth/me`              | Signed-in React session   | Restores saved conversation threads and turns.                                                                                                                                                                                                             |
| PUT `/api/v1/auth/workspace/mochi` | Signed-in React session   | Uses the existing revision-checked workspace API to save successful turns and create, rename, clear, or delete conversations in MySQL. Deleted Mochi conversation data is also removed from the normalized chat tables.                                    |

Successful generation returns `id`, `text`, `intent`, up to four allowlisted `actions`, `pose`, `at`, and `usage` when supplied by the provider. Token usage contains `inputTokens`, `outputTokens`, and `totalTokens`. A missing or foreign conversation gets the same HTTP 404. Authentication and CSRF failures use the existing Spring Security rules. Rate and quota limits return HTTP 429, invalid upstream responses return 502, unavailable dependencies return 503, and timeouts return 504.

Spring Boot applies per-account rate limits and an in-process concurrency limit. With account AI-sharing enabled, it can add up to eight saved turns and selected profile details. Progress summaries also require the user to opt in for the request. Detox suggestions require the saved AI-sharing preference and explicit consent on the request. These features forward totals and summaries. Both servers filter recognizable credentials, URLs, and browsing exports from free-form text. Action codes open guided screens, where users can review and confirm any saved change.

## Verification

On December 9, 2026, an isolated Spring Boot, FastAPI, and MySQL stack verified live responses from `gemini-3.5-flash-lite` using a synthetic account. Mochi recalled the project name from a persisted conversation after sign-in. Detox and progress opt-out checks, structured response validation, and simulated timeout, quota, and fallback checks passed.

| Live check | Input tokens | Output tokens | Total tokens |
| --- | ---: | ---: | ---: |
| Mochi, two turns | 744 | 84 | 828 |
| Career guidance | 232 | 33 | 265 |
| Learning roadmap | 189 | 11 | 200 |
| Detox suggestion | 167 | 43 | 210 |
| Step 13 progress summary | 402 | 65 | 467 |
| **End-to-end total** | **1,734** | **236** | **1,970** |

The standalone FastAPI smoke test used an additional 389 tokens.
