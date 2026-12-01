# Database Architecture — MindfulStep AI

> **Note:** This document defines provisional entity candidates and design standards for Phase 2. **No application tables have been created in Phase 1, Step 3.**

---

## 1. Local & Target Database Standards

| Property | Standard |
| :--- | :--- |
| **Database Engine** | MySQL (`8.0.46` retained locally; `8.4 LTS` compatible) |
| **Database Name** | `mindfulstep_db` |
| **Character Set / Collation** | `utf8mb4` / `utf8mb4_unicode_ci` |
| **Storage Engine** | `InnoDB` |
| **Timestamp Standard** | UTC (`TIMESTAMP` / `DATETIME` stored in UTC) |
| **Schema Management** | Flyway (`backend/src/main/resources/db/migration/`) |
| **ORM & Strategy** | Spring Data JPA + Hibernate (`ddl-auto=validate`) |
| **Connection Pooling** | HikariCP |

---

## 2. Planned Database Domains & Provisional Entity Candidates

### Identity and Access Management
* `users`
* `roles`
* `user_roles`
* `user_profiles`
* `refresh_tokens`

### Privacy and Consent
* `user_consents`
* `consent_history`
* `privacy_preferences`
* `data_deletion_requests`

### Browser Activity Monitoring
* `browser_devices`
* `website_categories`
* `websites`
* `activity_sessions`
* `daily_usage_summaries`

### Adaptive Digital Detox
* `detox_plans`
* `detox_rules`
* `usage_limits`
* `detox_interventions`
* `detox_progress`

### Gamification
* `user_points`
* `points_transactions`
* `badges`
* `user_badges`
* `challenges`
* `user_challenges`
* `streaks`

### Productivity Management
* `focus_sessions`
* `tasks`
* `goals`
* `productivity_logs`

### Career Guidance
* `career_profiles`
* `skills`
* `user_skills`
* `career_paths`
* `career_recommendations`
* `skill_assessments`

### Personalized Learning Roadmaps
* `learning_roadmaps`
* `roadmap_milestones`
* `learning_resources`
* `learning_progress`

### AI Chatbot
* `chat_sessions`
* `chat_messages`
* `ai_recommendations`

### Analytics and Administration
* `analytics_snapshots`
* `notifications`
* `audit_logs`
* `system_settings`

---

## 3. Database Design Standards (Phase 2+)

* **Normalization:** Target Third Normal Form (3NF) where appropriate; evaluate denormalization (e.g., `daily_usage_summaries`, `analytics_snapshots`) only when justified by query patterns.
* **Naming:** Consistent `snake_case` for all table and column names.
* **Keys & Constraints:** Explicit primary keys, foreign key constraints, and unique constraints for business identifiers (e.g., `email`, `slug`, `domain`).
* **Indexing:** Index foreign keys and frequent filter/sort columns (`user_id`, `created_at`, `session_date`, etc.).
* **Timestamps:** Store and process all application timestamps in **UTC**.
* **Transactions & Concurrency:** Manage transactions in Spring Boot `@Service` boundaries; use optimistic locking (`@Version`) where concurrent updates occur (e.g., `user_points`, `streaks`).
* **Pagination:** Enforce pagination on all list/analytics queries.
* **Cascading:** Avoid uncontrolled `ON DELETE CASCADE` on audit/history tables; handle lifecycle cleanup explicitly.
* **Migrations & Validation:** Flyway owns all DDL changes; Hibernate runs with `ddl-auto=validate` and `open-in-view=false`.
* **Retention & Auditing:** Apply data retention policies to granular browsing telemetry and maintain privacy-aware audit logs.
