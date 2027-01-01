ALTER TABLE focus_session
    ADD COLUMN started_at DATETIME(6) DEFAULT NULL,
    ADD COLUMN ended_at DATETIME(6) DEFAULT NULL,
    ADD COLUMN verified BIT(1) NOT NULL DEFAULT 0;

ALTER TABLE user_profile
    ADD COLUMN cyber_pet_stage INT NOT NULL DEFAULT 0;

ALTER TABLE arcade_allowance
    ADD COLUMN last_played_at_ms BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN last_saved_round_ms BIGINT NOT NULL DEFAULT 0;

CREATE TABLE reward_timer (
    user_id BIGINT NOT NULL,
    kind VARCHAR(8) NOT NULL,
    timer_id CHAR(36) CHARACTER SET ascii NOT NULL,
    timezone VARCHAR(80) NOT NULL,
    minutes INT NOT NULL,
    started_ms BIGINT NOT NULL,
    remaining_ms BIGINT NOT NULL,
    running_since_ms BIGINT DEFAULT NULL,
    PRIMARY KEY (user_id, kind),
    CONSTRAINT fk_reward_timer_user FOREIGN KEY (user_id) REFERENCES user_account(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE educational_game_round (
    user_id BIGINT NOT NULL,
    game_name VARCHAR(60) NOT NULL,
    played_at DATETIME(6) NOT NULL,
    played_day DATE NOT NULL,
    score INT NOT NULL,
    correct_count INT NOT NULL,
    answered_count INT NOT NULL,
    PRIMARY KEY (user_id, game_name, played_at),
    CONSTRAINT fk_educational_round_user FOREIGN KEY (user_id) REFERENCES user_account(id) ON DELETE CASCADE,
    INDEX idx_educational_round_user_day (user_id, played_day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
