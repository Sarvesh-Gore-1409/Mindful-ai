# Educational resources and YouTube

Career discovery, roadmap concept cards, Mochi, and Golden Study use the existing learning resource cards. Signed-in users can search for videos, browse the curated courses, save or remove a resource, report completion, or confirm an attachment to an approved study block.

## Spring Boot settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `YOUTUBE_API_ENABLED` | `false` | Enable search and metadata lookup with a configured key. |
| `YOUTUBE_API_KEY` | Empty | API key for a Google Cloud project with YouTube Data API v3 enabled. Restrict it to that API and store it in the Spring Boot environment. |
| `YOUTUBE_API_TIMEOUT_MS` | `2500` | Per-request connection and read timeout, bounded to 100–10000 ms. |

The React client calls Spring Boot. Spring Boot sends the `X-Goog-Api-Key` header to Google. Searches contain a catalog career, concept, level, requested learning objective, and preferred language. Account identifiers and chat history stay in MindfulStep. See [YouTube search](https://developers.google.com/youtube/data/reference/rest/v3/search/list), [video metadata](https://developers.google.com/youtube/data/reference/rest/v3/videos/list), and [Google API key guidance](https://docs.cloud.google.com/docs/authentication/api-keys-best-practices).

## Authenticated endpoints

All routes use the current Spring Security session. Mutations require the CSRF token. Where a request includes `accountEmail`, it must match the active session.

| Endpoint | Inputs and behavior |
| --- | --- |
| GET `/api/v1/resources/videos` | Optional `careerId`, `conceptId`, `topicTitle`, `level`, `language`, `minutes`, and `objective`. Returns the resolved topic, practice reserve, up to two primary videos, and curated fallback courses. |
| GET `/api/v1/resources/courses` | Accepts the same options and returns resources from the curated catalog. |
| POST `/api/v1/resources/save` | `kind` (`course` or `video`), `resourceId`, `accountEmail`. Saves a verified reference to the active account. Repeated saves are idempotent. |
| GET `/api/v1/resources/saved` | Restores the active account's library and learner-reported completion. |
| DELETE `/api/v1/resources/saved/{id}` | Removes the current user's saved entry. An absent or foreign ID returns 404. |
| PATCH `/api/v1/resources/saved/{id}/completion` | `completed` and `accountEmail`. Records or clears learner-reported completion. |
| POST `/api/v1/resources/attach` | `kind`, `resourceId`, optional `conceptId`, `slotKey`, `start`, `end`, optional `previousResourceUrl`, `confirmed: true`, `accountEmail`. Updates one approved study block and returns the existing timetable response. Stale block or resource details return 409. |

Defaults are the active catalog concept or a starter concept, English, 20 minutes, and `learn`. Valid levels are `beginner`, `intermediate`, and `advanced`. Languages are `en`, `hi`, `ta`, `te`, `es`, and `fr`. Duration ranges from 5 to 240 minutes. Objectives are `learn`, `practice`, and `revise`. A supplied topic title can match a catalog concept or a known alias.

Search uses YouTube `search.list` and fetches exact duration, public status, channel, and thumbnail via `videos.list`. A video must fit after reserving at least five minutes or 30% of the block, whichever is longer. The API rejects videos with an explicitly different language and labels videos whose audio language is unavailable. Live streams, nonpublic videos, and indicated age-restricted videos are excluded. The timetable attachment rechecks the fit against the actual chosen block.

## Fallback, quota, and persistence

Spring Boot caches public video responses in memory for up to 12 hours. The per-instance budget allows 80 upstream searches and 500 video metadata lookups per Pacific day. Quota errors pause provider calls until the next Pacific day. Other provider failures use a short cooldown. Duration changes share cached search results. Disabled, unavailable, and no-fit responses include curated study options.

The catalog reuses official resources from the career roadmaps and includes Khan Academy practice. Each course distinguishes access to the learning material from any separate certificate fee. Archived course previews may have different enrollment options. See [Khan Academy statistics and probability](https://www.khanacademy.org/math/statistics-probability) and [SWAYAM course access and certification](https://examform.nptel.ac.in/about).

Flyway V10 adds saved bookmarks and independent completion timestamps. MySQL keeps the user’s selected reference and completion state. The provider’s titles, thumbnails, and durations are refreshed through the short-lived server cache. Approved study blocks use the existing timetable attachment fields. Watching a video or reporting resource completion leaves roadmap mastery unchanged.

## Deployment verification

Set both YouTube variables in the Spring Boot process environment before startup. If you store them in `backend/.env`, load them into the terminal or IDE run configuration first. Then use **Find videos** on a roadmap or in Golden Study.

On December 9, 2026, Chrome and the authenticated API verified live beginner programming recommendations. The title, thumbnail, channel, duration, and watch link matched YouTube metadata. A 60-minute Golden Study block reserved 18 minutes for practice, and the five-minute session returned curated courses. Cache reuse, provider quota and timeout handling, video persistence, and confirmed timetable attachments passed regression checks.
