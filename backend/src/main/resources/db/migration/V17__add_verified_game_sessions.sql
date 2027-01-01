CREATE TABLE verified_game_session (
    id CHAR(36) NOT NULL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    auth_version BIGINT NOT NULL,
    game_slug VARCHAR(40) NOT NULL,
    lease_holder CHAR(36),
    zone_id VARCHAR(80) NOT NULL,
    started_ms BIGINT NOT NULL,
    expires_ms BIGINT NOT NULL,
    challenge JSON NOT NULL,
    answers JSON NOT NULL,
    receipt JSON,
    INDEX idx_verified_game_user_expiry (user_id, expires_ms),
    CONSTRAINT fk_verified_game_owner FOREIGN KEY (user_id) REFERENCES user_account(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE educational_game_round
    ADD COLUMN verification_id CHAR(36) DEFAULT NULL,
    ADD UNIQUE INDEX uk_educational_round_verification (verification_id);
