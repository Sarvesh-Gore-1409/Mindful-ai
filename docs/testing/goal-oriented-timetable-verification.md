# Mochi goal-oriented timetable and learning

Open the Gen Z dashboard, choose **Create my timetable** in Mochi, and start the guided routine. Authenticated answers, saved and watched lecture selections, and daily reflections use Spring Boot’s account workspace and MySQL. The existing dev account fallback keeps demonstration state in the current tab.

## Implementation checklist

- [x] Existing cream and peach design, Mochi and learner avatars, chat bubbles, reactions, text composer and voice controls.
- [x] Preferred-name greeting and mood choices, career choice and custom goal, interest suggestions, and learning experience.
- [x] One question at a time with quick choices, custom fields, skip, back, edit and pause. Progress reflects the currently applicable questions.
- [x] School, college, work or other commitments; custom per-day ranges; commute and home arrival; morning routine, lunch and rest; coaching, tuition and CCG branches with days and travel.
- [x] Separate academic and career learning durations, exam revision, learning period, recreational time, games, personal activities, dinner, bedtime and independent Saturday and Sunday learning targets.
- [x] Deterministic conflict checks, preserved existing fixed commitments, protected sleep and meals, transparent reductions when requested flexible activities do not fit, and explicit approval.
- [x] Editable color-coded daily table, timeline, weekly view, daily distribution, and CSV export. Replacing an approved plan requires confirmation.
- [x] Golden Study Block, concept pathway, a practical task, verified curated videos, books and practice sites. Lecture duration is compared with the planned block, with a split suggestion when needed.
- [x] Saved and watched lecture status and selected lecture on the approved timetable. The video provider handles playback.
- [x] Dashboard timetable, focus timer, game links and latest recorded quiz feedback, digital balance, reflection, and existing progress and achievement exports.
- [x] Existing landing and login routes retained. The scheduling extension is used in the Gen Z planner.
- [ ] Live Gemini generation and YouTube Data API credentials. The planner uses an explicitly labeled guided adapter and curated resources. Video coverage varies by concept, with a search link for topics outside the catalog.
- [ ] Automatic browser or phone usage collection. Digital balance uses manually recorded usage where available.
- [ ] Git commit and push, which require separate approvals in `AGENTS.md`.

## Files and data flow

- `frontend/src/features/workspace/goalRoutine.ts` holds the validated question state, conditional transitions and edit invalidation.
- `frontend/src/features/workspace/goalScheduler.ts` generates the daily and weekly schedule and validates draft edits. `timetable.ts` and `timetableExport.ts` share activity categories, reschedule records and CSV export.
- `frontend/src/features/genz/mochi/` contains the conversation, inline routine controls, timetable views, dashboard widgets and learning resource catalog.
- `frontend/src/features/genz/Dashboard.tsx`, `Progress.tsx` and the existing timetable and game routes consume the approved plan and recorded activity.
- `backend/src/main/java/com/mindfulstep/backend/account/` validates Gen Z routine state, timetable metadata and saved game results. The existing JSON workspace stores the data. This feature requires no new tables or migration.
- `frontend/src/test/goal-planning.test.ts` and `backend/src/test/java/com/mindfulstep/backend/account/RoutineWorkspaceRulesTest.java` exercise branches, resumption, constraints, allocation, scheduling edits and persistence validation.

## Verification

TypeScript and lint passed. All 60 frontend and 33 backend tests passed. The Vite production build and Spring Boot packaging succeeded. Vite emitted its existing large-chunk warning.

Chrome verified the full flow against Spring Boot and isolated MySQL, including reload and resume, weekday coaching, invalid arrival and overlap feedback, all three timetable views, CSV export, saved and attached lectures, dashboard synchronization, focus timer launch and reflection. The generated planner region passed the scoped axe WCAG A/AA scan. At 390 px, the dashboard had no horizontal page overflow. Desktop and mobile screenshots are available from the verification run.

Run `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` from `frontend/`. The production build uses the configured `VITE_API_BASE_URL`. Run Maven `verify` in `backend/`.

For an end-to-end verification, register with a disposable account and choose a career and college hours. Reload before the wake-up question and resume the conversation. After entering selected coaching weekdays, exercise one invalid arrival time and one overlapping draft edit. Switch between views, export CSV, save and attach a lecture, approve the timetable and check the dashboard’s Golden Study Block. Start the focus timer and verify the persisted daily reflection and mobile layout.

Representative source references for the curated catalog include [Fireship’s Godot video](https://www.youtube.com/watch?v=QKgTZWbwD1U), [StatQuest’s bias and variance lesson](https://www.youtube.com/watch?v=EuBBz3bI-aA), and [Code.org’s IP addresses and DNS lesson](https://www.youtube.com/watch?v=5o8CwafCxnU).

The plan uses the browser’s local wall-clock routine and stores the detected time zone. Scheduled durations are aggregated from the plan. Activity completion, focus and games come from recorded results. A completed timer never marks a concept as mastered.
