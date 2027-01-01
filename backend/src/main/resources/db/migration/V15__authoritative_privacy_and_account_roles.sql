ALTER TABLE user_account
    ADD COLUMN account_role VARCHAR(10) NOT NULL DEFAULT 'USER',
    ADD COLUMN is_active BIT(1) NOT NULL DEFAULT 1,
    ADD COLUMN workspace_privacy_version BIGINT NOT NULL DEFAULT 0,
    ADD CONSTRAINT chk_account_role CHECK (account_role IN ('USER', 'ADMIN'));

ALTER TABLE user_consent
    ADD COLUMN share_with_ai BIT(1) NOT NULL DEFAULT 0,
    ADD COLUMN privacy_revision BIGINT NOT NULL DEFAULT 0;

UPDATE user_consent AS consent
JOIN user_account AS account ON account.id = consent.user_id
SET consent.share_with_ai = 1
WHERE JSON_EXTRACT(account.workspace, '$.profile.privacy.shareWithAi') = CAST('true' AS JSON);
