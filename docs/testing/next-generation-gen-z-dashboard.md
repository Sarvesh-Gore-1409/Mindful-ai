# Gen Z dashboard verification

Preview at [localhost:5191](http://localhost:5191/dashboard). The local preview uses Spring Boot on port 8089 and its own MySQL database. Sign in or select the Gen Z experience to open the dashboard.

## Implementation checklist

- [x] Cream and peach styling, responsive overview and collapsible sidebar with the selected avatar and active route.
- [x] Personal welcome with Mochi, recorded learning streak, local play and replay, mute, and quiet mode. Automatic quiet mode follows the Golden Study timer. The header offers manual overrides and shows actual current and upcoming activities.
- [x] Existing illustrated guided chat, option pills, custom answers, and saved conversations. Career cards can open the new interest quiz in chat.
- [x] Favorite subjects and guided interest quiz, up to two career pathways and two curated free resources per view, degree or elective details, explicit career confirmation, and a saved concept roadmap.
- [x] Existing conversational timetable, school and college branches, wake, travel, coaching, self-study and sleep, weekend preferences, overlap validation, and approved-plan synchronization.
- [x] Golden Study Block with approved-plan completion, course pinning, focus timer, curated lectures matched to the block, and offline practice.
- [x] CSS 3D Skill Runner with keyboard, touch, and untimed quiz controls. Cartoon Doomscroll Dragon with beginner and advanced rounds, knowledge questions and feedback. Passive Cyber-Pet with six stages and color choices.
- [x] Shared 15-minute allowance across Gen Z games, including legacy games. The account allowance requires an approved Golden Study Block marked complete, pauses when hidden, and restores remaining time on refresh. The server serializes competing play sessions and enforces the cap and local calendar reset.
- [x] Account game scores, question review, first-completion XP, passive pet growth, and offline alternatives after the cap.
- [x] Existing manually entered app usage and browsing estimates, seven-day analytics, planned recreation, recorded focus and study time, transparent Focus Score, reports, achievements, and export.
- [x] Existing authentication and other cohort routes. TypeScript, lint, tests and production packaging verified.
- [ ] Live consent-based browser measurement and actual most-used websites. The screen-time page identifies its manually entered data and example report.
- [ ] Live Gemini and YouTube APIs. Mochi uses guided replies. The resource catalog contains curated official links and does not need API credentials.

## Verification

- Frontend TypeScript, ESLint and Vite production build passed. Vitest passed 65 tests across 15 files. Vite reported two existing entry and scene chunks above its 500 kB warning threshold.
- Maven offline verification passed all 36 backend tests and produced the Spring Boot JAR. Flyway applied V4 on the local MySQL instance and readiness reported both services up.
- Chrome verified registration, personalized greeting, quiet override, approved study completion, the account allowance, concurrent starts, timer release, two-card discovery, persisted course pin, the runner and its movement button, saved score, one dragon turn, hidden-tab pause, pet evolution and no mobile horizontal overflow at 390 px. The discovery results passed the scoped axe WCAG AA checks. Unit tests exercise the exact 15-minute boundary and midnight restoration without waiting 15 minutes.
- Local captures in `frontend/node_modules/.tmp/` include desktop and mobile dashboards, Mochi chat, degree pathways, the runner, dragon and cyber-pet. The existing timetable capture is `goal-timetable-desktop.png`.

## Files

- Dashboard layout, header and navigation in `frontend/src/features/genz/{Dashboard,NextDashboard,HeaderTools}.tsx`, `frontend/src/features/genz/nextDashboard.css`, `frontend/src/components/layout/Sidebar.tsx` and `frontend/src/app/router/AppRouter.tsx`.
- Quiet mode and speech in `frontend/src/features/genz/audio.ts`, `frontend/src/features/genz/BuddyReminder.tsx` and `frontend/src/features/workspace/VoiceControls.tsx`.
- Discovery, course data and scoring in `frontend/src/features/genz/{Discovery.tsx,discoveryData.ts}`. Chat integration and study completion in `frontend/src/features/genz/mochi/{Cards,LearningSession}.tsx` and `frontend/src/features/workspace/timetable.ts`.
- Arcade, games, timer and pet in `frontend/src/features/genz/arcade/`, `frontend/src/pages/dashboard/GamesPage.tsx`, `frontend/src/features/workspace/games.ts`, and the existing knowledge game and brain game components.
- Server allowance and security in `backend/src/main/java/com/mindfulstep/backend/account/{ArcadeAllowance,ArcadeController,GenZWorkspaceRules}.java`, `backend/src/main/java/com/mindfulstep/backend/config/SecurityConfig.java`, and `backend/src/main/resources/db/migration/V4__create_arcade_allowance.sql`.
- Automated coverage in `frontend/src/test/arcade-discovery.test.ts` and `backend/src/test/java/com/mindfulstep/backend/account/ArcadeAllowanceTest.java`. See the [goal-oriented timetable verification](./goal-oriented-timetable-verification.md) and [Mochi verification](./mochi-verification.md) for earlier flow details.

## Deployment and behavior

Flyway must apply V4 before account arcade requests can succeed. The account allowance uses the time zone established on first access. An open timed game counts up to its next lease expiry if the browser closes before it can release the session. The browser-only demo uses local storage and cross-tab locking where the browser provides Web Locks. Releasing a lease preserves the round in the current tab. Refreshing preserves the allowance and saved scores.

The course catalog links to publisher pages. The catalog distinguishes free learning material, free provider certificates, and optional paid credentials. [Harvard CS50](https://cs50.harvard.edu/x/) · [Harvard CS50 Python](https://cs50.harvard.edu/python/) · [Google Machine Learning Crash Course](https://developers.google.com/machine-learning/crash-course) · [W3C Accessibility Fundamentals](https://www.w3.org/WAI/fundamentals/).

Git commit and push are pending the separate approvals in [AGENTS.md](../../AGENTS.md). Proposed commit `feat(gen-z): connect career discovery and the mindful arcade`.
