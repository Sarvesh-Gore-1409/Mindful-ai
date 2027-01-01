# Career guidance and learning roadmaps

Signed-in Gen Z, Millennial, Gen X, and Explore Freely users can open Career or Roadmap under `/dashboard`. Career and roadmap messages in Mochi open the same workflow. Existing discovery, questionnaire, and guided roadmap screens remain available.

The questionnaire uses the account's experience category, academic qualification, favorite subjects, interests, existing skills, career aspiration, weekly study time, and preferred learning method. The verified catalog covers eight career paths. Recommendations include up to two options, skills and gaps, relevant degree fields, free resources, and a practical project. Academic rules distinguish future study from options whose entry requirements need to be checked with an institution. Admission requirements and career outcomes vary.

## Spring Boot endpoints

All routes require a valid session. Mutations also require a CSRF token from `GET /api/v1/auth/csrf` and the current `accountEmail` in the payload. Spring Boot derives ownership and experience from the session. Each response uses the project's standard envelope and returns the account's updated guidance view.

| Method and route | Request | Behavior |
| --- | --- | --- |
| POST `/api/v1/career/recommendations` | `questionnaire`, `useGemini`, `accountEmail` | Save answers and return up to two eligible catalog options. Rerunning this endpoint preserves the confirmed goal and saved roadmaps. |
| POST `/api/v1/career/select` | `careerId`, `previousCareerId` (null for first choice), `confirmed: true`, `accountEmail` | Confirm a catalog goal. A stale previous goal returns HTTP 409. Prior roadmaps stay available when the account switches back to their career. |
| POST `/api/v1/roadmap/generate` | `careerId`, `useGemini`, `accountEmail` | Generate a paced roadmap for the confirmed goal. Merge saved progress using stable concept IDs. |
| GET `/api/v1/roadmap` | None | Return saved questionnaire, recommendations, confirmed goal, and its current roadmap. Also return catalog options and skills for the questionnaire. |
| PATCH `/api/v1/roadmap/concepts/{id}/progress` | `status` and `accountEmail` | Update progress for a concept in the account's active roadmap. Accepted statuses are `not_started`, `in_progress`, and `completed`. |

For the questionnaire, submit `education` (`school`, `secondary`, `diploma`, `undergraduate`, `postgraduate`, or `unspecified`), arrays of supported `subjects`, `interests`, and `skills`, a catalog career ID or `explore` as `aspiration`, `weeklyMinutes` from 15 to 1200, and `method` (`video`, `reading`, or `practice`).

The roadmap includes beginner, intermediate, and advanced concepts, dependencies, exercises, assessment questions with self-check answers, project milestones, and curated links. The intended study pace uses weekly time, known skills, learning method, and cohort. Users can attach a concept to an approved learning slot after picking a block and confirming. This uses `PUT /api/v1/auth/workspace/timetable` and adds a `learningConcept` with `id` and `title` to the existing activity. Golden Study displays the concept assigned to today's block.

Flyway V8 creates the account-scoped `career_guidance` table. It stores the questionnaire, recommendation results, the confirmed personalized goal, roadmap snapshots, and progress. Earlier profile selections and guided milestones remain in their existing workspace records.

## Gemini and fallback

Spring Boot uses `POST /api/v1/career/personalize` on FastAPI over the existing authenticated service connection. Choose **Use Gemini to personalize this request** to send the selected questionnaire options and the vetted shortlist or concept titles. Account identity, credentials, and browser history stay in MindfulStep.

The structured provider response contains catalog IDs and a pacing option. FastAPI and Spring Boot check the response against the supplied candidates, required count, and allowed values. Spring Boot builds the final guidance using the catalog and eligibility rules. The response exposes `gemini` or `rules` in `recommendationSource` or the roadmap's `source`. Service timeouts, quota errors, invalid responses, or a disabled provider use rule-based results.

No new secret is needed. Use the shared key on Spring Boot and FastAPI and configure Gemini in FastAPI when ready. Live verification remains on the project wrap-up checklist. See [service settings](mochi-gemini.md#server-configuration) and the [project reminder](../development-progress.md#project-wrap-up-reminder).

The resource catalog uses official materials such as [Harvard CS50x](https://cs50.harvard.edu/x/), [freeCodeCamp Responsive Web Design](https://www.freecodecamp.org/learn/responsive-web-design-v9/), [MIT OpenCourseWare Python](https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/), and [NPTEL/SWAYAM Principles of Management](https://onlinecourses.nptel.ac.in/noc21_mg30/preview). Some platforms charge separately for exams or certificates.
