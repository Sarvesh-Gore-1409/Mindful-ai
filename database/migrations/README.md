# Database Migrations Note

The **authoritative** Flyway application schema migrations live in:

`backend/src/main/resources/db/migration/`

This `database/migrations/` directory is reserved for database-level administrative migration notes or DBA helper scripts only. Do **not** duplicate Flyway `V*__*.sql` files here.
