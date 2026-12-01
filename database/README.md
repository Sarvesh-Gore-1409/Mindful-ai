# MindfulStep AI — Database Setup & Administration Guide

## 1. Overview & Required Version
MindfulStep AI uses **MySQL** (`8.0.46` installed locally; `8.4 LTS` compatible) with **InnoDB** storage engine, **utf8mb4** encoding, and **Flyway** for schema migrations.

## 2. Local Configuration Standards

| Property | Value |
| :--- | :--- |
| Host | `localhost` |
| Port | `3306` |
| Database | `mindfulstep_db` |
| Character Set / Collation | `utf8mb4` / `utf8mb4_unicode_ci` |
| Runtime User | `mindfulstep_user` |
| Migration User | `mindfulstep_migrator` |
| Authoritative Flyway Path | `backend/src/main/resources/db/migration/` |

---

## 3. Database & User Creation

### Step A: Initialize `mindfulstep_db`
Run [init.sql](init.sql) as `root` in a new PowerShell window (or MySQL Workbench):
```powershell
mysql -u root -p -h localhost -P 3306 < database/init.sql
```

### Step B: Create Least-Privilege Users
1. Copy [create-users.sql.example](create-users.sql.example) to `database/create-users.local.sql` (this filename is gitignored).
2. Replace `REPLACE_WITH_RUNTIME_PASSWORD` and `REPLACE_WITH_MIGRATION_PASSWORD` with strong, unique passwords.
3. Execute as `root`:
```powershell
mysql -u root -p -h localhost -P 3306 < database/create-users.local.sql
```
4. Delete `database/create-users.local.sql` after execution if you do not need it on disk.

---

## 4. Credential Management & Future Spring Boot Integration

* Copy root `.env.example` to `.env` locally (never commit `.env`).
* Note: **Spring Boot does not automatically load arbitrary root `.env` files.** During backend development, supply `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `DB_MIGRATION_USERNAME`, and `DB_MIGRATION_PASSWORD` via PowerShell environment variables, Eclipse/VS Code run configurations, or an explicit env loader.

Future `application.properties` configuration:
```properties
spring.datasource.url=${DB_URL}
spring.datasource.username=${DB_USERNAME}
spring.datasource.password=${DB_PASSWORD}

spring.jpa.hibernate.ddl-auto=validate
spring.jpa.open-in-view=false

spring.flyway.enabled=true
spring.flyway.user=${DB_MIGRATION_USERNAME}
spring.flyway.password=${DB_MIGRATION_PASSWORD}
spring.flyway.locations=classpath:db/migration
```

---

## 5. MySQL Workbench Connections

Create three separate connections using Windows Credential Manager (never plain-text files):
1. **MindfulStep AI — Administrator:** `localhost:3306`, user `root`
2. **MindfulStep AI — Application:** `localhost:3306`, user `mindfulstep_user`, default schema `mindfulstep_db`
3. **MindfulStep AI — Migration:** `localhost:3306`, user `mindfulstep_migrator`, default schema `mindfulstep_db`

---

## 6. Verification Commands

Run [verify.sql](verify.sql) with both accounts:
```powershell
mysql -u mindfulstep_user -p -h localhost -P 3306 -D mindfulstep_db < database/verify.sql
mysql -u mindfulstep_migrator -p -h localhost -P 3306 -D mindfulstep_db < database/verify.sql
```

---

## 7. Backup & Recovery Strategy

### Local Backup Command (Windows)
```powershell
mysqldump -u root -p `
  --single-transaction `
  --databases mindfulstep_db `
  --result-file="database/backups/mindfulstep_db_backup.sql"
```

* **Frequency:** Before major Flyway migrations or schema refactors.
* **Storage & Git Exclusion:** Store in `database/backups/` (excluded from Git via `.gitignore`).
* **Retention & Encryption:** Rotate local backups periodically; encrypt production backups at rest with restricted IAM/OS permissions.
* **Verification & Recovery Testing:** Verify backup file integrity and test restores only against an isolated temporary database—never overwrite an active database without approval.

---

## 8. Troubleshooting Guide

| Issue | Resolution |
| :--- | :--- |
| **MySQL service not running** | Open `services.msc` or run `Start-Service MySQL80` in an elevated PowerShell; set Startup Type to Automatic. |
| **Access denied (`1045`)** | Verify username, host (`localhost`), and password; confirm user was created for `'user'@'localhost'`. |
| **Port `3306` conflict** | Run `Get-NetTCPConnection -LocalPort 3306` to identify the owning PID and resolve the conflict. |
| **`mysql` command not recognized** | Open a new PowerShell window (since `C:\Program Files\MySQL\MySQL Server 8.0\bin` was added to User `PATH`). |
| **Incorrect credentials** | Check environment variables (`$env:DB_PASSWORD`) and MySQL Workbench vault entries. |
| **Unknown database (`1049`)** | Run `database/init.sql` as `root` to create `mindfulstep_db`. |
| **Existing account conflicts** | Run `SELECT User, Host FROM mysql.user;` and `SHOW GRANTS FOR ...;` before altering grants. |
| **Insufficient privileges** | Ensure DDL/Flyway runs with `mindfulstep_migrator` and runtime DML runs with `mindfulstep_user`. |
| **Character encoding mismatch** | Confirm `mindfulstep_db` uses `utf8mb4` and `utf8mb4_unicode_ci` via `database/verify.sql`. |
