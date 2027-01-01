# Database Architecture & ER Diagram — MindfulStep AI

**Schema Status:** Normalized schema active through Flyway `V12` (`mindfulstep_db`, `utf8mb4` / `utf8mb4_unicode_ci`, `InnoDB`).

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    user_account ||--o| user_profile : has
    user_account ||--o| user_consent : grants
    user_account ||--o| detox_plan : configures
    user_account ||--o| arcade_allowance : tracks
    user_account ||--o{ password_reset_token : requests
    user_account ||--o{ career_goal : pursues
    user_account ||--o{ learning_milestone : completes
    user_account ||--o{ timetable_activity : schedules
    user_account ||--o{ chat_conversation : owns
    chat_conversation ||--o{ chat_message : contains
    user_account ||--o{ chat_message : authors
    user_account ||--o{ browser_activity : records
    user_account ||--o{ daily_usage_summary : aggregates
    user_account ||--o{ focus_session : logs
    user_account ||--o{ game_result : plays
    user_account ||--o{ xp_transaction : earns
    user_account ||--o{ user_achievement : unlocks
```

---

## 2. Implemented Tables (`V2`–`V7`)

### Identity, Recovery & Arcade (`V2`–`V5`)
* `user_account` — Core account identity (`id`, `email`, `preferred_name`, `password_hash`, `experience`, `terms_accepted_at`, `auth_version`, `workspace` JSON preserved during transition, `workspace_migrated_at`, `workspace_migration_version`).
* `arcade_allowance` — Daily Gen Z arcade time budget and lease (`email` FK -> `user_account(email)`).
* `password_reset_token` & `password_recovery_rate_limit` — Hashed single-use password reset tokens and sliding-window rate limits.

### Normalized Workspace Tables (`V6` + Backfill `V7` + `WorkspaceNormalizationService`)
| Table | Unique Scope | Purpose |
| :--- | :--- | :--- |
| `user_profile` | `uk_user_profile_user (user_id)` | Preferences, academic/professional details, timetable defaults, routine state |
| `career_goal` | `uk_career_goal_user_path (user_id, career_path)` | Selected career paths, learning style, short/long goals |
| `learning_milestone` | `uk_learning_milestone_user_key (user_id, milestone_key)` | Concept mastery stages & saved/watched resources |
| `timetable_activity` | `uk_timetable_activity_user_entry (user_id, entry_key)` | Weekly schedule slots and dated completion/skip logs |
| `chat_conversation` | `uk_chat_conversation_user_thread (user_id, thread_uuid)` | Mochi, adaptive companion, and onboarding conversations |
| `chat_message` | `uk_chat_message_conv_uuid (conversation_id, message_uuid)` | Message history, intent, topic, hearts, and action pointers |
| `browser_activity` | `uk_browser_activity_user_entry (user_id, entry_uuid)` | Manual usage plus consent-gated extension sessions (`source='extension'`, domain, category, start/end timestamps and active milliseconds from V12) |
| `daily_usage_summary` | `uk_daily_usage_user_date (user_id, summary_date)` | Aggregated daily screen-time and learning minutes |
| `focus_session` | `uk_focus_session_user_key (user_id, session_key)` | Recorded focus sessions (`session_date`, `duration_minutes`) |
| `game_result` | `uk_game_result_user_game (user_id, game_name)` | Educational game play counts, best scores, and last round telemetry |
| `xp_transaction` | `uk_xp_transaction_user_event (user_id, event_key)` | Deduplicated XP reward ledger (`focus`, `quiz`, `offline`, `milestone`, `weekly`, `game`) |
| `user_achievement` | `uk_user_achievement_user_code (user_id, achievement_code)` | Unlocked badges derived from verified milestones and XP events |
| `user_consent` | `uk_user_consent_user (user_id)` | Browser monitoring consent, pause toggle, excluded domains, consent start and activity deletion cutoff from V12 |
| `website_category` | `(user_id, domain)` | Account-scoped custom category for measured browser reports (V12) |
| `detox_plan` | `uk_detox_plan_user (user_id)` | Daily detox targets, recommendation status, tapering steps, reschedules |

---

## 3. Migration & Backward-Compatibility Strategy
1. **Flyway `V6`:** Creates all 14 normalized tables with `ON DELETE CASCADE` foreign keys to `user_account(id)` and adds migration tracking columns (`workspace_migration_version`, `workspace_migrated_at`).
2. **Flyway `V7` + `WorkspaceBackfillRunner`:** Idempotently backfills existing `user_account.workspace` JSON rows (`INSERT IGNORE` / `ON DUPLICATE KEY UPDATE`), first in SQL (`V7` -> version `1`) and then across all dynamic JSON maps via Java (`WorkspaceNormalizationService` -> version `2`).
3. **Dual-Write Compatibility:** `JdbcAccountStore.save(...)` updates `user_account.workspace` JSON (preserving `GET /api/v1/auth/me` and `PUT /api/v1/auth/workspace/{section}` contracts) and synchronously persists normalized JPA entities inside the same `@Transactional` boundary.
4. **Original Data Safety:** `user_account.workspace` is preserved untouched until full live MySQL parity is verified.
