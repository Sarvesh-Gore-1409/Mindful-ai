CREATE TABLE user_account (
    id BIGINT NOT NULL AUTO_INCREMENT,
    email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
    preferred_name VARCHAR(80) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    experience VARCHAR(20) NOT NULL,
    terms_accepted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    workspace JSON DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_account_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
