ALTER TABLE user_account
    ADD COLUMN auth_version BIGINT NOT NULL DEFAULT 0;

CREATE TABLE password_reset_token (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    token_hash BINARY(32) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    used_at DATETIME(6) DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_password_reset_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES user_account(id) ON DELETE CASCADE,
    INDEX idx_reset_user_used (user_id, used_at),
    INDEX idx_reset_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE password_recovery_rate_limit (
    bucket_key BINARY(32) NOT NULL,
    window_start BIGINT NOT NULL,
    attempts SMALLINT UNSIGNED NOT NULL,
    PRIMARY KEY (bucket_key),
    INDEX idx_recovery_rate_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
