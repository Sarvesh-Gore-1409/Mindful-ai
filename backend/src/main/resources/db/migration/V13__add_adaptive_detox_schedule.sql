ALTER TABLE detox_plan
    ADD COLUMN adaptive_start_date DATE DEFAULT NULL,
    ADD COLUMN adaptive_timezone VARCHAR(80) DEFAULT NULL,
    ADD COLUMN adaptive_targets VARCHAR(20) DEFAULT NULL,
    ADD COLUMN adaptive_paused BIT(1) NOT NULL DEFAULT 0,
    ADD COLUMN last_reminder_at DATETIME(6) DEFAULT NULL;
