-- MindfulStep AI
-- Phase 1, Step 3
-- Read-only database connectivity, encoding, and privilege verification

USE mindfulstep_db;

SELECT
    DATABASE() AS active_database,
    CURRENT_USER() AS authenticated_user,
    VERSION() AS mysql_version;

SELECT
    SCHEMA_NAME,
    DEFAULT_CHARACTER_SET_NAME,
    DEFAULT_COLLATION_NAME
FROM INFORMATION_SCHEMA.SCHEMATA
WHERE SCHEMA_NAME = 'mindfulstep_db';

SELECT
    @@default_storage_engine AS storage_engine,
    @@session.time_zone AS session_timezone;

SHOW GRANTS;

SELECT COUNT(*) AS existing_table_count
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = 'mindfulstep_db';

SELECT 1 AS connectivity_test;
