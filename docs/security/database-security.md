# Database Security Guidelines — MindfulStep AI

## 1. Principle of Least Privilege & Account Separation

MindfulStep AI enforces strict separation across three MySQL accounts:

| Account | Scope | Allowed Privileges | Prohibited |
| :--- | :--- | :--- | :--- |
| `root` | Local DBA / Admin | Full administrative access | Never used by Spring Boot runtime or Flyway |
| `mindfulstep_migrator` | `mindfulstep_db.*` only | `SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES` | No `SUPER`, `GRANT OPTION`, or access to other schemas |
| `mindfulstep_user` | `mindfulstep_db.*` only | `SELECT, INSERT, UPDATE, DELETE` | No DDL (`CREATE`, `ALTER`, `DROP`), no admin privileges |

---

## 2. Credential Management & Transport Security

* **Strong Unique Passwords:** `mindfulstep_user` and `mindfulstep_migrator` must use unique, high-entropy passwords—never reuse the `root` password.
* **Environment-Based Configuration:** Credentials are supplied via environment variables (`DB_USERNAME`, `DB_PASSWORD`, `DB_MIGRATION_USERNAME`, `DB_MIGRATION_PASSWORD`) and never hardcoded or committed to Git.
* **Local-Only Development Binding:** Local accounts are scoped to `'localhost'` (`3306`) rather than wildcard `'%'` hosts.
* **Production TLS:** Production database connections must enforce TLS/SSL verification; never disable SSL verification as a default configuration.

---

## 3. Application-Layer Protections

* **SQL Injection Prevention:** Use Spring Data JPA parameterized queries and Criteria/JPQL bindings; never concatenate user input into raw SQL.
* **Secure Backup Handling:** Local backups in `database/backups/` are excluded by `.gitignore`. Production backups must be encrypted at rest and restricted to authorized operators.
* **Encryption Considerations:** Hash user passwords with BCrypt/Argon2; encrypt sensitive tokens/secrets at rest where applicable.
* **Database Audit Logging:** Track consent changes, role changes, and administrative actions in `audit_logs` without logging raw secrets or PII.

---

## 4. Privacy, Consent & Data Minimization

* **Consent-Based Monitoring:** Browser activity tracking is disabled until explicit user consent is recorded (`user_consents`).
* **Data Export & Deletion:** Support user-initiated data export and deletion (`data_deletion_requests`).
* **Retention Policies:** Aggregate older granular browser activity into daily summaries and purge raw session records on schedule.
* **Restricted Access:** `chat_sessions`, `chat_messages`, and `career_profiles` are strictly scoped to the owning user (and authorized admin diagnostics only where consented/anonymized).
* **Prohibited Data Collection:** MindfulStep AI must **never** collect or store:
  * Browser passwords
  * Keystrokes
  * Private messages from external websites
  * Sensitive webpage content
  * Unnecessary complete URLs containing private query parameters
  * Browser authentication cookies
* **Gemini Data Minimization:** Never send raw browsing histories or personally identifiable information (PII) to the Gemini API by default.

---

## 5. Phase 2 Privilege Refinement (`flyway_schema_history`)
Currently `mindfulstep_user` holds `SELECT, INSERT, UPDATE, DELETE` on `mindfulstep_db.*`. Once Phase 2 business tables are created via Flyway, restrict `mindfulstep_user` to explicit business tables (or revoke write access to `flyway_schema_history`) so the runtime account cannot alter migration history.
