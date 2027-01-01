CREATE TABLE career_guidance (
    user_id BIGINT NOT NULL,
    guidance_state JSON NOT NULL,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_career_guidance_account FOREIGN KEY (user_id) REFERENCES user_account(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
