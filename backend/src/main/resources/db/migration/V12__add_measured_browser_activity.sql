ALTER TABLE browser_activity
    ADD COLUMN started_at DATETIME(3) DEFAULT NULL,
    ADD COLUMN ended_at DATETIME(3) DEFAULT NULL,
    ADD COLUMN active_milliseconds INT DEFAULT NULL,
    ADD INDEX idx_browser_activity_measurement (user_id, source, started_at),
    ADD INDEX idx_browser_activity_expiry (source, ended_at);

ALTER TABLE user_consent
    ADD COLUMN activity_allowed_since DATETIME(6) DEFAULT NULL,
    ADD COLUMN activity_deleted_through DATETIME(6) DEFAULT NULL;

UPDATE user_consent
SET activity_allowed_since = UTC_TIMESTAMP(6)
WHERE consent_granted = 1 AND tracking_paused = 0;

CREATE TABLE website_category (
    user_id BIGINT NOT NULL,
    domain VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    category VARCHAR(30) NOT NULL,
    PRIMARY KEY (user_id, domain),
    CONSTRAINT fk_website_category_user FOREIGN KEY (user_id) REFERENCES user_account(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
