CREATE TABLE arcade_allowance (
    email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
    zone_id VARCHAR(80) NOT NULL,
    play_day DATE NOT NULL,
    used_ms INT NOT NULL DEFAULT 0,
    lease_holder CHAR(36) DEFAULT NULL,
    charged_at_ms BIGINT NOT NULL DEFAULT 0,
    expires_at_ms BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (email),
    CONSTRAINT fk_arcade_account FOREIGN KEY (email) REFERENCES user_account(email) ON DELETE CASCADE,
    CONSTRAINT chk_arcade_duration CHECK (used_ms BETWEEN 0 AND 900000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
