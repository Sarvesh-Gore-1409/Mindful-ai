# Mochi Gen Z chatbot

Mochi opens on the Gen Z dashboard, at `/dashboard/assistant`, and from the floating chat button on other Gen Z pages. Authenticated users get their saved profile name and chat workspace. Demo chats stay in the current tab. The older guided setup is available at `/dashboard/assistant?setup=1`.

## Implementation checklist

- [x] Cream and peach header, illustrated robot and selectable learner avatars, asymmetrical bubbles, dotted conversation surface, and reduced-motion styling.
- [x] Context-aware guided conversation, suggested replies, keyboard and multiline input, voice playback and opt-in microphone, reactions, copy, and retry.
- [x] Account-scoped history with resume, new chat, rename, search, clear, and confirmed deletion. The first save migrates earlier chats and removes their legacy copies. Concurrent saves detect a stale revision.
- [x] Career comparison and confirmation, including 3D animation, concept roadmaps with learning resources and milestone tracking, and an 11-step school or college timetable draft with explicit approval.
- [x] Recorded screen-time and learning summaries, a timetable-based scrolling planner, real game links and latest saved results, progress and achievements, and PDF export.
- [x] Guided tutor lessons for Java inheritance, arrays, and CSS Flexbox, with examples, quizzes, and saved concepts.
- [x] Existing sign-up, login, landing page, other cohort dashboards, and dashboard feature routes retained.
- [ ] Live Gemini responses. No configured FastAPI/Gemini service is available. The UI identifies its scripted replies.
- [ ] Automatic website or phone monitoring. The app reports manually logged usage and available timetable, focus, and game records.
- [ ] Git commit and push. These require separate approvals under `AGENTS.md`.

## Implementation files

- `frontend/src/features/genz/mochi/` contains the chat, illustrations, cards, planner, tutor, validation, and shared history access.
- `frontend/src/features/genz/` uses Mochi in the dashboard, assistant, dock and settings, retains the original guided setup, and adds the animation career path and practice questions.
- `frontend/src/features/workspace/VoiceControls.tsx` exposes the existing on-device voice tools to the message and composer controls.
- `frontend/src/features/workspace/games.ts` and `frontend/src/pages/dashboard/GamesPage.tsx` retain the latest Gen Z round’s score, correct answers, concepts and earned XP.
- `frontend/src/features/auth/account-api.ts` and `backend/src/main/java/com/mindfulstep/backend/account/` integrate Mochi with the authenticated Spring Boot workspace and validate scoped MySQL writes. No database schema migration is required for Mochi.
- `frontend/src/test/mochi.test.ts` and `backend/src/test/java/com/mindfulstep/backend/account/MochiWorkspaceRulesTest.java` cover reply routing, redaction, tutor data, saved conversation validation and game counts.

## Verification

The frontend type checker and lint passed, all 55 Vitest tests passed, and the Vite production build completed. Maven verified all 32 backend tests and packaged the Spring Boot application. Vite reported its existing large-chunk warning.

A Chrome walkthrough against Spring Boot and isolated MySQL verified saved history migration, message reactions and reload, a rejected stale revision, career and timetable approval, quiz answers, saved game results and XP, PDF export, avatar selection, search and deletion, and the retry path. Desktop and 390 px mobile screenshots were captured. Mobile verification included an on-screen composer and no horizontal page overflow. Browser audio hardware was not part of the automated run.

Run the frontend type checker, lint, Vitest suite, and production build. The production build needs `VITE_API_BASE_URL`. Run Maven `verify` in `backend/` with the available Maven installation.

For a browser smoke test, use a disposable database. Register a Gen Z user, send a greeting, react to a reply, expand the chat, and reload. Choose and confirm a career, fill in the timetable wizard and approve its draft, complete and save a Cloud Jump Trivia round, and open Mochi again to review the score. Ask for a tutoring quiz and a progress report, export the PDF, and check the history controls. Open the expanded chat at mobile width and verify the composer is visible and there is no horizontal page overflow. Try saving from two stale sessions and verify that the newer revision is kept.

The guide keeps five saved threads with up to twenty messages each. Roadmap recommendations and tutor explanations use a curated local catalog. Spoken replies and dictation depend on the browser’s local voice features. Game summaries show the latest saved round per title. Timetable drafts remain local until approval.
