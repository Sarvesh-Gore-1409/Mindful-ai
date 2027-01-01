# Timetable Generation & Intelligent Scheduling API

Spring Boot implements deterministic conflict-checked scheduling across all four experience categories (`genZ`, `millennial`, `genX`, `freely`), integrating career roadmaps, Golden Study Block recommendations, Mochi conversational rescheduling, MySQL normalization, and optional Gemini scheduling insight via FastAPI (`POST /api/v1/timetable/suggest`).

## Design Guarantees

1. **Authoritative Conflict & Sleep Protection**: Fixed commitments, coaching/tuition blocks, commute/home-arrival cutoffs, and sleep intervals are validated and protected by Spring Boot (`TimetableScheduler`). Overlapping fixed commitments or commitments extending into protected sleep hours return `400 TIMETABLE_CONFLICT`.
2. **Draft Preview Before Save**: `POST /api/v1/timetable/generate` and `POST /api/v1/timetable/regenerate` generate non-persisted drafts (`approved: false, draft: true, requiresConfirmation: true`). Existing approved schedules remain active until the client submits `PUT /api/v1/timetable` with `confirmed: true`.
3. **Career & Golden Study Block Integration**: `CareerTimetableBridge` resolves the active career goal, next uncompleted roadmap lesson, and curated learning resource reference (`learningConcept` + `resource`), attaching them to the scheduled Golden Study Block.
4. **Optional Gemini Advice with Deterministic Fallback**: When `useGemini: true`, Spring Boot requests a period preference and short scheduling explanation from the Python AI service (`POST /api/v1/timetable/suggest`). All timing bounds and overlap checks still run in Spring Boot, and unavailable/invalid AI responses fall back automatically to rule-based explanations (`aiSource: "rules"`).
5. **15-Minute Arcade Safeguard Preserved**: Activity status updates (`PATCH /api/v1/timetable/activities/{id}/status`) synchronize `timetable_activity` completion status and `user_account.workspace.timetable.activityLog` so completing today's Golden Study Block unlocks the daily 15-minute arcade allowance without changing `ArcadeAllowance` caps.

## Authenticated Endpoints

All endpoints require an authenticated session (`SIGN_IN_REQUIRED` `401` when missing), a valid `X-CSRF-TOKEN` header for mutations, and an `accountEmail` matching the signed-in principal (`WORKSPACE_SESSION_MISMATCH` `403` on mismatch).

| Method | Endpoint | Purpose | Persists? |
| --- | --- | --- | --- |
| `GET` | `/api/v1/timetable` | Restore approved 7-day timetable, slot IDs, Golden Study recommendation, and completion log | Read-only |
| `POST` | `/api/v1/timetable/generate` | Generate a personalized weekday + weekend timetable draft from routine/settings/career context | No (draft only) |
| `POST` | `/api/v1/timetable/regenerate` | Regenerate/reschedule a draft from updated durations, periods, or natural-language Mochi instructions | No (draft only) |
| `PUT` | `/api/v1/timetable` | Confirm (`confirmed: true`), conflict-validate, and persist approved timetable to `user_account` + `timetable_activity` | Yes (transactional) |
| `PATCH` | `/api/v1/timetable/activities/{id}/status` | Set `completed`, `skipped`, or `scheduled` for a DB activity ID or `d{day}-i{index}` slot key | Yes (transactional) |

## Internal AI Endpoint (`ai-service/`)

- `POST /api/v1/timetable/suggest` (protected by `X-AI-Service-Key`): Accepts anonymized study budgets, free weekday/weekend minutes, active career/concept titles, and candidate free periods (`morning`, `afternoon`, `evening`). Returns bounded `preferred`, `explanation`, and `focusNote`.

## MySQL Migration

- `V9__add_timetable_activity_concept_and_resource.sql` adds nullable columns (`concept_id`, `concept_title`, `resource_title`, `resource_url`, `resource_provider`) to `timetable_activity`.
