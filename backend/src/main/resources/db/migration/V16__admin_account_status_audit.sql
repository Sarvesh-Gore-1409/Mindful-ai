CREATE TABLE admin_action_audit (
    id BIGINT NOT NULL AUTO_INCREMENT,
    actor_user_id BIGINT NOT NULL,
    target_user_id BIGINT NOT NULL,
    action VARCHAR(16) NOT NULL,
    recorded_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT ck_admin_action CHECK (action IN ('ACTIVATE', 'DEACTIVATE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
