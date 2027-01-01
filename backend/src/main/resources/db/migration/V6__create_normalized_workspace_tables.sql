-- MindfulStep AI
-- V6: Create normalized workspace tables and migration tracking columns
-- Preserves existing user_account, arcade_allowance, and password recovery tables.

ALTER TABLE user_account
    ADD COLUMN workspace_migrated_at DATETIME(6) DEFAULT NULL,
    ADD COLUMN workspace_migration_version INT NOT NULL DEFAULT 0;

CREATE TABLE user_profile (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    cohort VARCHAR(20) NOT NULL DEFAULT 'student',
    experience VARCHAR(20) NOT NULL,
    target VARCHAR(240) NOT NULL DEFAULT '',
    goals VARCHAR(240) NOT NULL DEFAULT '',
    skills VARCHAR(240) NOT NULL DEFAULT '',
    interests_text VARCHAR(500) NOT NULL DEFAULT '',
    work_status VARCHAR(80) NOT NULL DEFAULT '',
    break_duration_minutes INT NOT NULL DEFAULT 20,
    focus_minutes INT NOT NULL DEFAULT 25,
    preferred_hours VARCHAR(80) NOT NULL DEFAULT '',
    reduction_target_minutes INT NOT NULL DEFAULT 30,
    offline_activity VARCHAR(80) NOT NULL DEFAULT '',
    reminders_enabled BIT(1) NOT NULL DEFAULT 0,
    distraction VARCHAR(120) DEFAULT NULL,
    hidden_modules_text VARCHAR(500) DEFAULT NULL,
    appearance VARCHAR(20) NOT NULL DEFAULT 'peach',
    pet_skin VARCHAR(20) NOT NULL DEFAULT 'peach',
    time_zone VARCHAR(80) NOT NULL DEFAULT 'UTC',
    wake_time VARCHAR(5) NOT NULL DEFAULT '07:00',
    sleep_time VARCHAR(5) NOT NULL DEFAULT '22:30',
    learning_target_minutes INT NOT NULL DEFAULT 20,
    recreation_target_minutes INT NOT NULL DEFAULT 30,
    commute_minutes INT NOT NULL DEFAULT 0,
    preferred_period VARCHAR(20) NOT NULL DEFAULT 'afternoon',
    estimated_daily_minutes INT DEFAULT NULL,
    journey_step INT NOT NULL DEFAULT 0,
    journey_paused BIT(1) NOT NULL DEFAULT 0,
    journey_approved BIT(1) NOT NULL DEFAULT 0,
    routine_cursor VARCHAR(40) DEFAULT NULL,
    routine_answers_text TEXT DEFAULT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_user_profile_user UNIQUE (user_id),
    CONSTRAINT fk_user_profile_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE career_goal (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    career_path VARCHAR(60) NOT NULL,
    learning_style VARCHAR(240) DEFAULT NULL,
    short_term_goal VARCHAR(240) DEFAULT NULL,
    long_term_goal VARCHAR(240) DEFAULT NULL,
    is_primary BIT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_career_goal_user_path UNIQUE (user_id, career_path),
    CONSTRAINT fk_career_goal_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE,
    INDEX idx_career_goal_user_primary (user_id, is_primary)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE learning_milestone (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    milestone_key VARCHAR(60) NOT NULL,
    source_type VARCHAR(20) NOT NULL DEFAULT 'concept',
    stage VARCHAR(30) NOT NULL DEFAULT 'not-started',
    saved BIT(1) NOT NULL DEFAULT 0,
    watched BIT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_learning_milestone_user_key UNIQUE (user_id, milestone_key),
    CONSTRAINT fk_learning_milestone_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE,
    INDEX idx_learning_milestone_user_stage (user_id, stage)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE timetable_activity (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    entry_key VARCHAR(160) NOT NULL,
    day_of_week INT NOT NULL,
    activity_date DATE DEFAULT NULL,
    start_time VARCHAR(5) NOT NULL,
    end_time VARCHAR(5) NOT NULL,
    label VARCHAR(120) NOT NULL,
    kind VARCHAR(20) NOT NULL,
    category VARCHAR(20) DEFAULT NULL,
    completion_status VARCHAR(20) NOT NULL DEFAULT 'scheduled',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_timetable_activity_user_entry UNIQUE (user_id, entry_key),
    CONSTRAINT fk_timetable_activity_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE,
    INDEX idx_timetable_activity_user_day (user_id, day_of_week, activity_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE chat_conversation (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    thread_uuid VARCHAR(64) NOT NULL,
    channel VARCHAR(20) NOT NULL,
    title VARCHAR(100) NOT NULL,
    avatar VARCHAR(20) NOT NULL DEFAULT 'sprout',
    revision BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_chat_conversation_user_thread UNIQUE (user_id, thread_uuid),
    CONSTRAINT fk_chat_conversation_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE,
    INDEX idx_chat_conversation_user_channel (user_id, channel)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE chat_message (
    id BIGINT NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    message_uuid VARCHAR(64) NOT NULL,
    role VARCHAR(20) NOT NULL,
    content VARCHAR(500) NOT NULL,
    intent VARCHAR(30) DEFAULT NULL,
    topic VARCHAR(120) DEFAULT NULL,
    hearted BIT(1) NOT NULL DEFAULT 0,
    action_id VARCHAR(40) DEFAULT NULL,
    subject VARCHAR(160) DEFAULT NULL,
    sent_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_chat_message_conv_uuid UNIQUE (conversation_id, message_uuid),
    CONSTRAINT fk_chat_message_conv FOREIGN KEY (conversation_id) REFERENCES chat_conversation (id) ON DELETE CASCADE,
    CONSTRAINT fk_chat_message_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE,
    INDEX idx_chat_message_user_sent (user_id, sent_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE browser_activity (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    entry_uuid VARCHAR(64) NOT NULL,
    domain_or_app VARCHAR(120) NOT NULL,
    category VARCHAR(30) NOT NULL,
    activity_date DATE NOT NULL,
    duration_minutes INT NOT NULL,
    source VARCHAR(20) NOT NULL DEFAULT 'manual',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_browser_activity_user_entry UNIQUE (user_id, entry_uuid),
    CONSTRAINT fk_browser_activity_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE,
    INDEX idx_browser_activity_user_date (user_id, activity_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE daily_usage_summary (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    summary_date DATE NOT NULL,
    estimated_minutes INT NOT NULL DEFAULT 0,
    phone_minutes INT NOT NULL DEFAULT 0,
    social_minutes INT NOT NULL DEFAULT 0,
    learning_minutes INT NOT NULL DEFAULT 0,
    source VARCHAR(30) NOT NULL DEFAULT 'manual',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_daily_usage_user_date UNIQUE (user_id, summary_date),
    CONSTRAINT fk_daily_usage_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE focus_session (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    session_key VARCHAR(80) NOT NULL,
    session_date DATE NOT NULL,
    duration_minutes INT NOT NULL,
    context_label VARCHAR(80) NOT NULL DEFAULT 'Focus',
    status VARCHAR(20) NOT NULL DEFAULT 'completed',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_focus_session_user_key UNIQUE (user_id, session_key),
    CONSTRAINT fk_focus_session_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE,
    INDEX idx_focus_session_user_date (user_id, session_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_result (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    game_name VARCHAR(60) NOT NULL,
    played_count INT NOT NULL DEFAULT 0,
    best_score INT NOT NULL DEFAULT 0,
    last_round_at DATETIME(6) DEFAULT NULL,
    last_round_day DATE DEFAULT NULL,
    last_score INT DEFAULT NULL,
    last_correct INT DEFAULT NULL,
    last_answered INT DEFAULT NULL,
    last_xp INT DEFAULT NULL,
    concepts_text VARCHAR(1000) DEFAULT NULL,
    missed_text VARCHAR(1000) DEFAULT NULL,
    days_text VARCHAR(1000) DEFAULT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_game_result_user_game UNIQUE (user_id, game_name),
    CONSTRAINT fk_game_result_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE xp_transaction (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    event_key VARCHAR(100) NOT NULL,
    event_type VARCHAR(30) NOT NULL,
    xp_amount INT NOT NULL,
    awarded_date DATE DEFAULT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_xp_transaction_user_event UNIQUE (user_id, event_key),
    CONSTRAINT fk_xp_transaction_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE,
    INDEX idx_xp_transaction_user_type (user_id, event_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_achievement (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    achievement_code VARCHAR(60) NOT NULL,
    title VARCHAR(100) NOT NULL,
    unlocked_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_user_achievement_user_code UNIQUE (user_id, achievement_code),
    CONSTRAINT fk_user_achievement_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_consent (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    consent_granted BIT(1) NOT NULL DEFAULT 0,
    tracking_paused BIT(1) NOT NULL DEFAULT 1,
    excluded_domains_text TEXT DEFAULT NULL,
    terms_accepted_at DATETIME(6) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_user_consent_user UNIQUE (user_id),
    CONSTRAINT fk_user_consent_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE detox_plan (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    daily_target_minutes INT NOT NULL DEFAULT 30,
    recommendation_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    step_targets_text VARCHAR(100) DEFAULT NULL,
    completed_steps_text VARCHAR(100) DEFAULT NULL,
    paused BIT(1) NOT NULL DEFAULT 0,
    reschedules_text TEXT DEFAULT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_detox_plan_user UNIQUE (user_id),
    CONSTRAINT fk_detox_plan_user FOREIGN KEY (user_id) REFERENCES user_account (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
