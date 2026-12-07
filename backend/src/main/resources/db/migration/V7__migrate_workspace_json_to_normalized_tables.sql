-- MindfulStep AI
-- V7: Repeatable baseline backfill from user_account.workspace JSON into normalized tables
-- Original user_account.workspace JSON is preserved untouched for verification & compatibility.
-- Dynamic JSON map sections (games, progress events, concepts, timetable logs, dailyUsage)
-- are further reconciled idempotently by WorkspaceNormalizationService (version 2).

INSERT INTO user_profile (
    user_id,
    cohort,
    experience,
    target,
    goals,
    skills,
    work_status,
    break_duration_minutes,
    focus_minutes,
    preferred_hours,
    reduction_target_minutes,
    offline_activity,
    reminders_enabled,
    distraction,
    appearance,
    pet_skin,
    time_zone,
    wake_time,
    sleep_time,
    learning_target_minutes,
    recreation_target_minutes,
    commute_minutes,
    preferred_period,
    estimated_daily_minutes,
    journey_step,
    journey_paused,
    journey_approved,
    routine_cursor
)
SELECT
    ua.id,
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.cohort')), ''), 'student'),
    ua.experience,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.target')), ''),
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.goals')), ''),
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.skills')), ''),
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.work')), ''),
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.profile.duration') AS SIGNED), 20),
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.profile.focus') AS SIGNED), 25),
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.hours')), ''),
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.profile.reduction') AS SIGNED), 30),
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.offline')), ''),
    IF(JSON_EXTRACT(ua.workspace, '$.profile.reminders') = true, 1, 0),
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.distraction')), 'null'),
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.appearance')), ''), 'peach'),
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.petSkin')), ''), 'peach'),
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.timetable.settings.timeZone')), ''),
             NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.routine.timeZone')), ''), 'UTC'),
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.timetable.settings.wake')), ''), '07:00'),
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.timetable.settings.sleep')), ''), '22:30'),
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.timetable.settings.learning') AS SIGNED), 20),
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.timetable.settings.recreation') AS SIGNED), 30),
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.timetable.settings.commute') AS SIGNED), 0),
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.timetable.settings.preferred')), ''), 'afternoon'),
    CAST(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.estimated') AS SIGNED),
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.step') AS SIGNED), 0),
    IF(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.paused') = true, 1, 0),
    IF(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.approved') = true, 1, 0),
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.routine.cursor')), 'null')
FROM user_account ua
ON DUPLICATE KEY UPDATE
    experience = VALUES(experience);

INSERT INTO user_consent (
    user_id,
    consent_granted,
    tracking_paused,
    terms_accepted_at
)
SELECT
    ua.id,
    IF(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.privacy.consent') = true, 1, 0),
    IF(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.privacy.paused') = false, 0, 1),
    ua.terms_accepted_at
FROM user_account ua
ON DUPLICATE KEY UPDATE
    terms_accepted_at = VALUES(terms_accepted_at);

INSERT IGNORE INTO career_goal (
    user_id,
    career_path,
    learning_style,
    short_term_goal,
    long_term_goal,
    is_primary
)
SELECT
    ua.id,
    LEFT(COALESCE(
        NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.path')), ''),
        NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.answers.career')), ''),
        NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.routine.answers.goal')), '')
    ), 60),
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.careerNotes.style')), 'null'),
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.careerNotes.shortGoal')), 'null'),
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.careerNotes.longGoal')), 'null'),
    1
FROM user_account ua
WHERE COALESCE(
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.path')), ''),
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.profile.genZJourney.answers.career')), ''),
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.routine.answers.goal')), '')
) IS NOT NULL;

INSERT IGNORE INTO detox_plan (
    user_id,
    daily_target_minutes,
    recommendation_status,
    paused
)
SELECT
    ua.id,
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.browsing.target') AS SIGNED), 30),
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.browsing.recommendation')), ''), 'pending'),
    IF(JSON_EXTRACT(ua.workspace, '$.browsing.detox.paused') = true, 1, 0)
FROM user_account ua
WHERE JSON_EXTRACT(ua.workspace, '$.browsing') IS NOT NULL;

INSERT IGNORE INTO browser_activity (
    user_id,
    entry_uuid,
    domain_or_app,
    category,
    activity_date,
    duration_minutes,
    source
)
SELECT
    ua.id,
    LEFT(jt.entry_id, 64),
    LEFT(jt.app_name, 120),
    LEFT(jt.category, 30),
    CAST(jt.entry_date AS DATE),
    jt.minutes,
    'manual'
FROM user_account ua
JOIN JSON_TABLE(
    COALESCE(JSON_EXTRACT(ua.workspace, '$.browsing.apps'), JSON_ARRAY()),
    '$[*]' COLUMNS (
        entry_id VARCHAR(64) PATH '$.id',
        app_name VARCHAR(120) PATH '$.name',
        category VARCHAR(30) PATH '$.category',
        entry_date VARCHAR(10) PATH '$.date',
        minutes INT PATH '$.minutes'
    )
) jt
WHERE jt.entry_id IS NOT NULL
  AND jt.app_name IS NOT NULL
  AND jt.entry_date REGEXP '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  AND jt.minutes IS NOT NULL;

INSERT IGNORE INTO chat_conversation (
    user_id,
    thread_uuid,
    channel,
    title,
    avatar,
    revision
)
SELECT
    ua.id,
    LEFT(jt.thread_id, 64),
    'mochi',
    LEFT(jt.title, 100),
    COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(ua.workspace, '$.mochi.avatar')), ''), 'sprout'),
    COALESCE(CAST(JSON_EXTRACT(ua.workspace, '$.mochi.revision') AS SIGNED), 0)
FROM user_account ua
JOIN JSON_TABLE(
    COALESCE(JSON_EXTRACT(ua.workspace, '$.mochi.threads'), JSON_ARRAY()),
    '$[*]' COLUMNS (
        thread_id VARCHAR(64) PATH '$.id',
        title VARCHAR(100) PATH '$.title'
    )
) jt
WHERE jt.thread_id IS NOT NULL AND jt.title IS NOT NULL;

INSERT IGNORE INTO chat_message (
    conversation_id,
    user_id,
    message_uuid,
    role,
    content,
    intent,
    topic,
    hearted,
    sent_at
)
SELECT
    cc.id,
    ua.id,
    LEFT(msg.msg_id, 64),
    LEFT(msg.msg_role, 20),
    LEFT(msg.msg_text, 500),
    NULLIF(msg.msg_intent, 'null'),
    NULLIF(msg.msg_topic, 'null'),
    IF(msg.msg_heart = true, 1, 0),
    COALESCE(STR_TO_DATE(LEFT(REPLACE(REPLACE(msg.msg_at, 'T', ' '), 'Z', ''), 19), '%Y-%m-%d %H:%i:%s'), UTC_TIMESTAMP(6))
FROM user_account ua
JOIN JSON_TABLE(
    COALESCE(JSON_EXTRACT(ua.workspace, '$.mochi.threads'), JSON_ARRAY()),
    '$[*]' COLUMNS (
        thread_id VARCHAR(64) PATH '$.id',
        NESTED PATH '$.messages[*]' COLUMNS (
            msg_id VARCHAR(64) PATH '$.id',
            msg_role VARCHAR(20) PATH '$.role',
            msg_text VARCHAR(500) PATH '$.text',
            msg_at VARCHAR(32) PATH '$.at',
            msg_intent VARCHAR(30) PATH '$.intent',
            msg_topic VARCHAR(120) PATH '$.topic',
            msg_heart BOOLEAN PATH '$.heart'
        )
    )
) msg
JOIN chat_conversation cc ON cc.user_id = ua.id AND cc.thread_uuid = msg.thread_id
WHERE msg.msg_id IS NOT NULL AND msg.msg_text IS NOT NULL;

UPDATE user_account
SET workspace_migration_version = 1,
    workspace_migrated_at = UTC_TIMESTAMP(6)
WHERE workspace_migration_version = 0;
