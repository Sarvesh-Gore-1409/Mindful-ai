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

## Animated buddy update

- The Gen Z account opens to a simple first-login screen. The mint robot uses the supplied video as a visual reference and animates its eyes, arm, mouth and posture for the relevant states. Reduced-motion settings pause those animations.
- The floating buddy opens from every Gen Z dashboard page. Spring Boot saves the latest 16 chat messages in the signed-in account's MySQL workspace. The user can clear those messages in the chat. Replies use built-in English and Hinglish guidance.
- Voice playback, dictation, language, microphone, volume and sound effects are optional. Audio stays on supported device services. Access to particular voices and speech languages depends on the browser and installed packs.
- The Brain Playground adds Sudoku, Word Puzzles, Quick Maths, Pattern Recognition and Reaction Time. Daily challenges, play dates, streaks, XP levels and best scores use the saved account data. Digital Habits supports manually entered per-app minutes and clearly labels example browser analytics.
- Career preferences can be edited and used to refresh recommendations. The daily and weekly planner remains editable and can show in-app reminders. Progress reports include completed activities, learning time and active days.
- Verification uses React on port 5185, Spring Boot on 8083, and an isolated MySQL instance on 3310. The existing account API and MySQL migrations are reused. Live LLM replies, hosted speech, background reminders and an application-usage collector require separate integrations.

## Interactive dashboard update

| Area | Implementation |
| --- | --- |
| Welcome and avatar | Gen Z uses the landing-page human mentor artwork by default. The mint robot remains selectable. First sign-in opens the conversation with the account holder's greeting. The header shows the current level and a voice toggle. The companion respects reduced motion and supports local voice selection and speech rate. |
| Conversation | Guided replies use a validated payload, restricted actions, safe inline formatting, and cards for careers, approved timetable entries, roadmap milestones, progress, and quizzes. Users can copy or regenerate replies. Proposed activities appear in chat before a separate timetable approval. |
| Roadmap | Concepts have prerequisites, practice tasks, resource bookmarks, an assessment, and distinct progress states. Career selection requires confirmation. YouTube suggestions are searches rather than guessed video links. |
| Games | Snakes & Ladders, Knowledge Flyer, and Cloud Jump Trivia use the curated category bank and the existing score and XP repository. The flyer offers physics-based flight and an untimed mode. Each game summarizes questions and explanations. |
| Reports and analytics | Completed focus minutes are dated. Reports compare completed learning with manual browsing estimates and provide local PNG and PDF downloads and print. The export starts with the display name and usage totals excluded. The focus index explains the weighting of the user's own recorded goals. |

### Verification and limits

- Frontend TypeScript, ESLint, all 50 Vitest tests, and the production build passed. Spring Boot passed 29 tests and produced the packaged JAR.
- Chrome verified registration, the automatic welcome panel, structured chat, saved concept milestones, all three games with persisted scores, a flying checkpoint and untimed fallback, PNG/PDF downloads, and the mobile game layout.

- Test environment uses React on port 5186, Spring Boot on 8084, and isolated MySQL on 3311. The existing account API, Flyway migrations, and session-based authorization are reused.
- Conversation remains a deterministic local adapter. A live FastAPI/Gemini service and browser extension were absent. Web speech requires browser support and a local installed voice. The mentor is animated 2D artwork with a static fallback. Rigged facial animation, automatic browser monitoring, streaming AI cancellation, and full server-side verification of game answers are still open.
- Work is on branch develop. AGENTS.md requires explicit approval before committing and separately before pushing. Proposed commit is feat(gen-z): connect learning games, roadmap, and progress exports.
