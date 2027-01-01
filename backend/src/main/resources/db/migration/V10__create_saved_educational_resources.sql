CREATE TABLE saved_educational_resource (
    user_id BIGINT NOT NULL,
    id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    resource_kind VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    resource_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    saved_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at DATETIME(6) DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_saved_resource_owner_key UNIQUE (user_id, resource_kind, resource_key),
    CONSTRAINT fk_saved_resource_account FOREIGN KEY (user_id) REFERENCES user_account(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
