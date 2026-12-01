-- MindfulStep AI
-- Phase 1, Step 3
-- Database initialization (idempotent, non-destructive)

CREATE DATABASE IF NOT EXISTS mindfulstep_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE mindfulstep_db;

SELECT DATABASE() AS database_name;

SELECT
    SCHEMA_NAME,
    DEFAULT_CHARACTER_SET_NAME,
    DEFAULT_COLLATION_NAME
FROM INFORMATION_SCHEMA.SCHEMATA
WHERE SCHEMA_NAME = 'mindfulstep_db';
