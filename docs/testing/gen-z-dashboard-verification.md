# Gen Z dashboard implementation and verification

The Gen Z selection opens `/gen-z/auth`. This route reuses the existing registration card and links to the existing sign-in page. A successful Gen Z registration or sign-in opens `/dashboard` using the authenticated account name and experience. The other experiences retain their existing routes and onboarding.

| Area | Status and evidence |
| --- | --- |
| Authentication and navigation | Verified in Chrome. Protected dashboard, self-signup, invalid-password message, returning session, logout, and separation between two test accounts. |
| Dashboard design | Implemented. Cream and peach palette, existing display and body fonts, illustrated companion, responsive navigation drawer and collapsible desktop sidebar, account controls, bento cards, and useful empty states. |
| Companion | Interactive prototype. Mira has two illustrated appearances, event-driven portrait animation, reduced-motion support, image fallback, and optional on-device voice controls. Open chat is page-local and links to the relevant dashboard module. Structured setup answers are saved. |
| Conversation and plan | Verified in Chrome. Free text or suggestions, pause and resume after a reload, edit/skip controls, consented preference persistence, initial career options, and a timetable proposal before approval. The conversation captures one principal commitment. Additional commitments can be added in the timetable. |
| Career and roadmap | Verified in Chrome. Suggested paths from interests, explanations, comparison controls, explicit career confirmation, persistent selection and milestones, curated learning resources, companion links, and a career-specific timetable activity. |
| Timetable | Verified in Chrome and automated tests. Daily and weekly views, fixed commitments, weekday/weekend selection, midnight-spanning shifts, overlap checks, review/approval, completion or skip tracking, and upcoming activity. Times use the browser’s local time. Draft edits preserve the approved plan until approval. |
| Screen time | Verified manual browsing entries and target calculations. The dashboard separates manual estimates from example charts. Actual tracked sites, durations, session counts, hourly analytics, and automatic interventions require the planned browser extension. |
| Browsing, focus, detox and offline | Implemented. Adjustable browsing targets, planned browsing windows, category breakdown for example data, scheduled focus launch, existing focus and offline timers, and an optional three-week detox plan that saves the user’s targets. Contextual interventions remain simulated. |
| Mind games | Eight playable routes with instructions, scores, and progress feedback. Chrome completed and saved Logic Master. Best scores and counts persist by account. Additional difficulty tiers and a rotating daily challenge remain open. |
| XP and achievements | Verified game XP and roadmap credit. The backend checks ranges and requires an existing saved game record before accepting its game reward. Unique game keys prevent repeated XP for the same title. Full server-side scoring of game answers, focus timing verification, and a transaction ledger remain open. |
| Progress | Implemented. Reports combine timetable completion, career milestones, focus sessions, game scores, XP, and estimates. Date filters apply to dated timetable marks and estimates. Focus and XP totals are lifetime totals. |
| Privacy | Implemented preferences for future monitoring, exclusions, pause, and consent. Users can delete setup answers and manual estimates. Account-wide data deletion and active extension enforcement remain open. |
| Production dependencies | FastAPI/Gemini, the Manifest V3 extension, and a rigged avatar are absent from this checkout. The assistant uses explicitly labeled rules and curated resources, and the animated artwork uses portrait motion. Independent facial blinking, articulated waving and lip synchronization require additional avatar assets. |

## Routes

- Registration `/gen-z/auth`, sign-in `/login`, overview `/dashboard`.
- Companion `/dashboard/assistant`, career `/dashboard/career`, timetable `/dashboard/timetable`, screen time `/dashboard/screen-time`.
- Games `/dashboard/games` and `/dashboard/games/{logic-master,memory-match,code-quest,brain-puzzle,career-quiz,flashcards,decision-master,focus-challenge}`.
- Roadmap `/dashboard/roadmap`, focus `/dashboard/focus`, detox `/dashboard/detox`, offline activities `/dashboard/offline`.
- Progress `/dashboard/progress`, achievements `/dashboard/achievements`, profile `/dashboard/profile`, settings `/dashboard/settings`, and privacy `/dashboard/privacy`.

## Files and API

- New Gen Z screens and companion logic are in `frontend/src/features/genz/`. Shared route, auth, layout, timetable, game, reward, browsing, voice and chart modules integrate the new views.
- Spring Boot reuses `GET /api/v1/auth/me` and the authenticated `PUT /api/v1/auth/workspace/{section}` API. `GenZWorkspaceRules` validates Gen Z profile, timetable, game and game-reward data. Records use the existing MySQL account workspace. This change reuses the two existing migrations.
- New automated coverage is in `frontend/src/test/genz-workspace.test.ts` and `backend/src/test/java/com/mindfulstep/backend/account/GenZWorkspaceRulesTest.java`.

## Verification results

- Frontend lint, TypeScript, 50 Vitest tests and the production build passed.
- Spring Boot completed 28 standard tests and packaged an executable JAR.
- The production frontend build reports two large chunks, including the pre-existing lazy landing mentor scene.

## Verification environment

React used port `5184`, Spring Boot used `8082`, and the isolated MySQL instance used `3309`. Flyway applied both existing migrations and readiness returned HTTP 200. The regular MySQL instance was outside this run.

Chrome exercised the new account flow, draft and approval, progress persistence, sign-in recovery, user isolation, and 390-pixel mobile layout. The screenshot files are `backend/target/gen-z-verification/dashboard-desktop.png` and `backend/target/gen-z-verification/dashboard-mobile.png`.
