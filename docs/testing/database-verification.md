# Database Verification Report — Phase 1, Step 3

**Date:** 2026-12-01
**Target Host:** `localhost:3306`
**Target Database:** `mindfulstep_db`

---

## Automated / Observed Checks

| Check | Status | Actual Result |
| :--- | :--- | :--- |
| MySQL CLI binary | **PASS** | `C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe Ver 8.0.46 for Win64 on x86_64 (MySQL Community Server - GPL)` |
| Port `3306` TCP connectivity (`Test-NetConnection`) | **PASS** | `TcpTestSucceeded : True` on `localhost:3306` |
| Windows Service (`Get-Service *MySQL*`) | **NOT VERIFIED** | Service Control Manager access denied inside sandbox (though TCP `3306` is listening, confirming MySQL is running) |
| `.gitignore` credential & backup protection (`git check-ignore`) | **PASS** | `.env`, `.env.local`, `database/create-users.local.sql`, `database/credentials/*`, `database/backups/*` ignored; `.env.example` and `.gitkeep` tracked |

---

## Interactive / Credential-Required Checks (Pending Local Execution)

These tests require interactive `root` or dedicated account passwords and must be executed locally in PowerShell or MySQL Workbench without exposing credentials:

| Test | Status | Command / Action |
| :--- | :--- | :--- |
| Test 1: Administrator connectivity & server variables (`SELECT VERSION();`, etc.) | **NOT VERIFIED** | `mysql -u root -p -h localhost -P 3306` |
| Database initialization (`database/init.sql`) | **NOT VERIFIED** | `mysql -u root -p -h localhost -P 3306 < database/init.sql` |
| Runtime & Migration user creation (`database/create-users.local.sql`) | **NOT VERIFIED** | Create from `database/create-users.sql.example` with strong passwords and execute as `root` |
| Test 2 & 4: `mindfulstep_user` connectivity & `SHOW GRANTS` | **NOT VERIFIED** | `mysql -u mindfulstep_user -p -h localhost -P 3306 -D mindfulstep_db < database/verify.sql` |
| Test 3 & 5: `mindfulstep_migrator` connectivity & `SHOW GRANTS` | **NOT VERIFIED** | `mysql -u mindfulstep_migrator -p -h localhost -P 3306 -D mindfulstep_db < database/verify.sql` |
| Test 6: Invalid authentication test | **NOT VERIFIED** | Single controlled attempt with wrong password -> expect `ERROR 1045 (28000): Access denied` |
| Test 7: `utf8mb4` / `utf8mb4_unicode_ci` verification | **NOT VERIFIED** | Included in `database/verify.sql` |
| Test 9: Optional CRUD & DDL permission test | **NOT EXECUTED** | Requires explicit approval after user creation |
