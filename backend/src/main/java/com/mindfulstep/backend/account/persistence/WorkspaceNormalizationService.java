package com.mindfulstep.backend.account.persistence;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

/**
 * Authoritative persistence and idempotent backfill service translating workspace
 * JSON sections into the 14 normalized MySQL tables via Spring Data JPA repositories.
 */
@Service
@Profile("(dev | prod) & !test & !bootstrap")
public class WorkspaceNormalizationService {

    private static final Logger log = LoggerFactory.getLogger(WorkspaceNormalizationService.class);
    private static final Map<String, Integer> XP_REWARDS = Map.of(
        "focus", 25,
        "quiz", 50,
        "offline", 15,
        "milestone", 30,
        "weekly", 100,
        "game", 20
    );

    private final UserProfileRepository profiles;
    private final CareerGoalRepository careerGoals;
    private final LearningMilestoneRepository milestones;
    private final TimetableActivityRepository timetableActivities;
    private final ChatConversationRepository conversations;
    private final ChatMessageRepository chatMessages;
    private final BrowserActivityRepository browserActivities;
    private final DailyUsageSummaryRepository dailyUsages;
    private final FocusSessionRepository focusSessions;
    private final GameResultRepository gameResults;
    private final XpTransactionRepository xpTransactions;
    private final UserAchievementRepository achievements;
    private final UserConsentRepository consents;
    private final DetoxPlanRepository detoxPlans;

    public WorkspaceNormalizationService(
            UserProfileRepository profiles,
            CareerGoalRepository careerGoals,
            LearningMilestoneRepository milestones,
            TimetableActivityRepository timetableActivities,
            ChatConversationRepository conversations,
            ChatMessageRepository chatMessages,
            BrowserActivityRepository browserActivities,
            DailyUsageSummaryRepository dailyUsages,
            FocusSessionRepository focusSessions,
            GameResultRepository gameResults,
            XpTransactionRepository xpTransactions,
            UserAchievementRepository achievements,
            UserConsentRepository consents,
            DetoxPlanRepository detoxPlans) {
        this.profiles = profiles;
        this.careerGoals = careerGoals;
        this.milestones = milestones;
        this.timetableActivities = timetableActivities;
        this.conversations = conversations;
        this.chatMessages = chatMessages;
        this.browserActivities = browserActivities;
        this.dailyUsages = dailyUsages;
        this.focusSessions = focusSessions;
        this.gameResults = gameResults;
        this.xpTransactions = xpTransactions;
        this.achievements = achievements;
        this.consents = consents;
        this.detoxPlans = detoxPlans;
    }

    @Transactional
    public void ensureBaseProfileAndConsent(long userId, String experience, Instant termsAcceptedAt) {
        profiles.findByUserId(userId).orElseGet(() -> {
            var entity = new UserProfileEntity();
            entity.setUserId(userId);
            entity.setExperience(truncate(experience, 20));
            return profiles.save(entity);
        });
        consents.findByUserId(userId).orElseGet(() -> {
            var entity = new UserConsentEntity();
            entity.setUserId(userId);
            entity.setConsentGranted(false);
            entity.setTrackingPaused(true);
            entity.setTermsAcceptedAt(termsAcceptedAt != null ? termsAcceptedAt : Instant.now());
            return consents.save(entity);
        });
    }

    @Transactional
    public void migrateFullWorkspace(long userId, String experience, Instant termsAcceptedAt, JsonNode workspace) {
        boolean firstConsent = consents.findByUserId(userId).isEmpty();
        ensureBaseProfileAndConsent(userId, experience, termsAcceptedAt);
        if (workspace == null || !workspace.isObject()) return;

        syncProfile(userId, experience, workspace.path("profile"), termsAcceptedAt);
        if (firstConsent) {
            var profile = workspace.path("profile");
            var legacyPrivacy = profile.path("privacy");
            if (!legacyPrivacy.isObject()) legacyPrivacy = profile.path("genZJourney").path("privacy");
            syncPrivacy(userId, legacyPrivacy, termsAcceptedAt);
        }
        syncRoutine(userId, experience, workspace.path("routine"));
        syncTimetable(userId, experience, workspace.path("timetable"));
        syncBrowsing(userId, workspace.path("browsing"));
        syncDailyUsage(userId, workspace.path("dailyUsage"));
        syncGames(userId, workspace.path("games"));
        syncProgress(userId, workspace.path("progress"));
        syncMochi(userId, workspace.path("mochi"));
        syncCompanion(userId, workspace.path("companion"));
        reconcileAchievements(userId);
    }

    @Transactional
    public void syncSection(long userId, String experience, Instant termsAcceptedAt, String section, JsonNode value) {
        ensureBaseProfileAndConsent(userId, experience, termsAcceptedAt);
        if (value == null || !value.isObject()) return;

        switch (section) {
            case "profile" -> syncProfile(userId, experience, value, termsAcceptedAt);
            case "routine" -> syncRoutine(userId, experience, value);
            case "timetable" -> syncTimetable(userId, experience, value);
            case "browsing" -> syncBrowsing(userId, value);
            case "dailyUsage" -> syncDailyUsage(userId, value);
            case "games" -> {
                syncGames(userId, value);
                reconcileAchievements(userId);
            }
            // Old clients can retain presentation state here. Timed and reward records
            // come from dedicated writes that validate their source.
            case "progress" -> { }
            case "mochi" -> syncMochi(userId, value);
            case "companion" -> syncCompanion(userId, value);
            default -> log.debug("Skipping normalization for unrecognized section: {}", section);
        }
    }

    private void syncProfile(long userId, String experience, JsonNode profile, Instant termsAcceptedAt) {
        if (profile.isMissingNode() || !profile.isObject()) return;

        var entity = profiles.findByUserId(userId).orElseGet(UserProfileEntity::new);
        entity.setUserId(userId);
        entity.setExperience(truncate(experience, 20));
        if (profile.hasNonNull("cohort")) entity.setCohort(truncate(profile.path("cohort").asString("student"), 20));
        if (profile.hasNonNull("target")) entity.setTarget(truncate(profile.path("target").asString(""), 240));
        if (profile.hasNonNull("goals")) entity.setGoals(truncate(profile.path("goals").asString(""), 240));
        if (profile.hasNonNull("skills")) entity.setSkills(truncate(profile.path("skills").asString(""), 240));
        if (profile.has("interests")) entity.setInterestsText(truncate(joinStrings(profile.path("interests")), 500));
        if (profile.hasNonNull("work")) entity.setWorkStatus(truncate(profile.path("work").asString(""), 80));
        if (profile.path("duration").isIntegralNumber()) entity.setBreakDurationMinutes(profile.path("duration").asInt(20));
        if (profile.path("focus").isIntegralNumber()) entity.setFocusMinutes(profile.path("focus").asInt(25));
        if (profile.hasNonNull("hours")) entity.setPreferredHours(truncate(profile.path("hours").asString(""), 80));
        if (profile.path("reduction").isIntegralNumber()) entity.setReductionTargetMinutes(profile.path("reduction").asInt(30));
        if (profile.hasNonNull("offline")) entity.setOfflineActivity(truncate(profile.path("offline").asString(""), 80));
        if (profile.path("reminders").isBoolean()) entity.setRemindersEnabled(profile.path("reminders").asBoolean());
        if (profile.has("distraction")) entity.setDistraction(truncateNullable(profile.path("distraction").asString(null), 120));
        if (profile.has("hiddenModules")) entity.setHiddenModulesText(truncateNullable(joinStrings(profile.path("hiddenModules")), 500));

        JsonNode journey = profile.path("genZJourney");
        if (journey.isObject()) {
            if (journey.path("step").isIntegralNumber()) entity.setJourneyStep(journey.path("step").asInt(0));
            if (journey.path("paused").isBoolean()) entity.setJourneyPaused(journey.path("paused").asBoolean());
            if (journey.path("approved").isBoolean()) entity.setJourneyApproved(journey.path("approved").asBoolean());
            if (journey.path("estimated").isIntegralNumber()) entity.setEstimatedDailyMinutes(journey.path("estimated").asInt());
            if (journey.hasNonNull("appearance")) entity.setAppearance(truncate(journey.path("appearance").asString("peach"), 20));
            if (journey.hasNonNull("petSkin")) entity.setPetSkin(truncate(journey.path("petSkin").asString("peach"), 20));
            applyTimetableSettings(entity, journey.path("settings"));

            syncCareerFromProfile(userId, profile.path("path").asString(""), journey);
            syncConcepts(userId, journey.path("concepts"));
            syncOnboardingChat(userId, journey.path("chat"));
        } else {
            syncCareerFromProfile(userId, profile.path("path").asString(""), null);
        }

        profiles.save(entity);
    }

    private void syncCareerFromProfile(long userId, String path, JsonNode journey) {
        String resolvedPath = path == null ? "" : path.strip();
        if (resolvedPath.isEmpty() && journey != null) {
            resolvedPath = journey.path("answers").path("career").asString("").strip();
        }
        if (resolvedPath.isEmpty()) return;

        String finalPath = truncate(resolvedPath, 60);
        var goal = careerGoals.findByUserIdAndCareerPath(userId, finalPath).orElseGet(CareerGoalEntity::new);
        goal.setUserId(userId);
        goal.setCareerPath(finalPath);
        goal.setPrimary(true);
        if (journey != null && journey.path("careerNotes").isObject()) {
            JsonNode notes = journey.path("careerNotes");
            goal.setLearningStyle(truncateNullable(notes.path("style").asString(null), 240));
            goal.setShortTermGoal(truncateNullable(notes.path("shortGoal").asString(null), 240));
            goal.setLongTermGoal(truncateNullable(notes.path("longGoal").asString(null), 240));
        }
        careerGoals.save(goal);
    }

    private void syncConcepts(long userId, JsonNode concepts) {
        if (!concepts.isObject()) return;
        for (var entry : concepts.properties()) {
            String key = truncate(entry.getKey(), 60);
            JsonNode val = entry.getValue();
            var milestone = milestones.findByUserIdAndMilestoneKey(userId, key).orElseGet(LearningMilestoneEntity::new);
            milestone.setUserId(userId);
            milestone.setMilestoneKey(key);
            milestone.setSourceType("concept");
            milestone.setStage(truncate(val.path("stage").asString("not-started"), 30));
            milestone.setSaved(val.path("saved").asBoolean(false));
            milestones.save(milestone);
        }
        reconcileAchievements(userId);
    }

    private void syncPrivacy(long userId, JsonNode privacy, Instant termsAcceptedAt) {
        if (!privacy.isObject()) return;
        var entity = consents.findByUserId(userId).orElseGet(() -> {
            var created = new UserConsentEntity();
            created.setUserId(userId);
            created.setTermsAcceptedAt(termsAcceptedAt != null ? termsAcceptedAt : Instant.now());
            return created;
        });
        boolean wasActive = entity.isConsentGranted() && !entity.isTrackingPaused();
        boolean granted = privacy.path("consent").asBoolean(false);
        boolean paused = privacy.path("paused").asBoolean(true);
        entity.setConsentGranted(granted);
        entity.setTrackingPaused(paused);
        if (granted && !paused && (!wasActive || entity.getActivityAllowedSince() == null)) {
            entity.setActivityAllowedSince(Instant.now());
        } else if (!granted || paused) {
            entity.setActivityAllowedSince(null);
        }
        if (privacy.has("excluded")) {
            entity.setExcludedDomainsText(joinStrings(privacy.path("excluded")));
        }
        consents.save(entity);
    }

    private void syncOnboardingChat(long userId, JsonNode chat) {
        if (!chat.isArray() || chat.isEmpty()) return;
        String threadUuid = "onboarding-" + userId;
        var conv = conversations.findByUserIdAndThreadUuid(userId, threadUuid).orElseGet(() -> {
            var created = new ChatConversationEntity();
            created.setUserId(userId);
            created.setThreadUuid(threadUuid);
            created.setChannel("onboarding");
            created.setTitle("Onboarding Check-in");
            return conversations.save(created);
        });
        int index = 0;
        for (JsonNode line : chat) {
            String msgUuid = "onboard-" + index++;
            String content = truncateNullable(line.path("content").asString(null), 500);
            if (content == null || content.isBlank()) continue;
            var msg = chatMessages.findByConversationIdAndMessageUuid(conv.getId(), msgUuid)
                .orElseGet(ChatMessageEntity::new);
            msg.setConversationId(conv.getId());
            msg.setUserId(userId);
            msg.setMessageUuid(msgUuid);
            msg.setRole(truncate(line.path("role").asString("Mira"), 20));
            msg.setContent(content);
            msg.setActionId(truncateNullable(line.path("actionId").asString(null), 40));
            if (msg.getSentAt() == null) msg.setSentAt(Instant.now());
            chatMessages.save(msg);
        }
    }

    private void syncRoutine(long userId, String experience, JsonNode routine) {
        if (routine.isMissingNode() || !routine.isObject()) return;
        var profile = profiles.findByUserId(userId).orElseGet(() -> {
            var created = new UserProfileEntity();
            created.setUserId(userId);
            created.setExperience(truncate(experience, 20));
            return created;
        });
        if (routine.hasNonNull("timeZone")) profile.setTimeZone(truncate(routine.path("timeZone").asString("UTC"), 80));
        if (routine.hasNonNull("cursor")) profile.setRoutineCursor(truncate(routine.path("cursor").asString(""), 40));
        if (routine.has("answers")) profile.setRoutineAnswersText(routine.path("answers").toString());
        profiles.save(profile);

        String routineGoal = routine.path("answers").path("goal").asString("").strip();
        if (!routineGoal.isEmpty()) {
            String pathKey = truncate(routineGoal, 60);
            var goal = careerGoals.findByUserIdAndCareerPath(userId, pathKey).orElseGet(CareerGoalEntity::new);
            goal.setUserId(userId);
            goal.setCareerPath(pathKey);
            careerGoals.save(goal);
        }

        JsonNode resources = routine.path("resources");
        if (resources.isObject()) {
            for (var entry : resources.properties()) {
                String key = truncate("res:" + entry.getKey(), 60);
                var milestone = milestones.findByUserIdAndMilestoneKey(userId, key).orElseGet(LearningMilestoneEntity::new);
                milestone.setUserId(userId);
                milestone.setMilestoneKey(key);
                milestone.setSourceType("resource");
                milestone.setSaved(entry.getValue().path("saved").asBoolean(false));
                milestone.setWatched(entry.getValue().path("watched").asBoolean(false));
                if (milestone.isWatched()) milestone.setStage("completed");
                else if (milestone.isSaved()) milestone.setStage("started");
                milestones.save(milestone);
            }
        }
    }

    private void syncTimetable(long userId, String experience, JsonNode timetable) {
        if (timetable.isMissingNode() || !timetable.isObject()) return;

        var profile = profiles.findByUserId(userId).orElseGet(() -> {
            var created = new UserProfileEntity();
            created.setUserId(userId);
            created.setExperience(truncate(experience, 20));
            return created;
        });
        applyTimetableSettings(profile, timetable.path("settings"));
        profiles.save(profile);

        if (timetable.has("reschedules") && timetable.path("reschedules").isObject()) {
            var detox = detoxPlans.findByUserId(userId).orElseGet(() -> {
                var created = new DetoxPlanEntity();
                created.setUserId(userId);
                return created;
            });
            detox.setReschedulesText(timetable.path("reschedules").toString());
            detoxPlans.save(detox);
        }

        JsonNode week = timetable.path("week");
        if (week.isArray()) {
            timetableActivities.deleteByUserIdAndEntryKeyStartingWith(userId, "slot:");
            // Flush removals before recreating slots whose keys may be reused.
            timetableActivities.flush();
            for (int day = 0; day < week.size() && day < 7; day++) {
                JsonNode rows = week.path(day);
                if (!rows.isArray()) continue;
                int index = 0;
                for (JsonNode row : rows) {
                    String start = truncate(row.path("start").asString("00:00"), 5);
                    String end = truncate(row.path("end").asString("00:00"), 5);
                    String label = truncate(row.path("label").asString("Activity"), 120);
                    String kind = truncate(row.path("kind").asString("routine"), 20);
                    String entryKey = truncate("slot:" + day + ":" + index++ + ":" + start + "-" + end, 160);
                    var activity = new TimetableActivityEntity();
                    activity.setUserId(userId);
                    activity.setEntryKey(entryKey);
                    activity.setDayOfWeek(day);
                    activity.setStartTime(start);
                    activity.setEndTime(end);
                    activity.setLabel(label);
                    activity.setKind(kind);
                    activity.setCategory(truncateNullable(row.path("category").asString(null), 20));
                    JsonNode concept = row.path("learningConcept");
                    if (concept.isObject()) {
                        activity.setConceptId(truncateNullable(concept.path("id").asString(null), 64));
                        activity.setConceptTitle(truncateNullable(concept.path("title").asString(null), 120));
                    }
                    JsonNode resource = row.path("resource");
                    if (resource.isObject()) {
                        activity.setResourceTitle(truncateNullable(resource.path("title").asString(null), 160));
                        activity.setResourceUrl(truncateNullable(resource.path("url").asString(null), 300));
                        activity.setResourceProvider(truncateNullable(resource.path("provider").asString(null), 80));
                    }
                    activity.setCompletionStatus("scheduled");
                    timetableActivities.save(activity);
                }
            }
        }

        JsonNode activityLog = timetable.path("activityLog");
        if (activityLog.isObject()) {
            for (var entry : activityLog.properties()) {
                String[] parts = entry.getKey().split("\\|");
                if (parts.length != 4) continue;
                LocalDate date = parseDate(parts[0]);
                if (date == null) continue;
                String entryKey = truncate("log:" + entry.getKey(), 160);
                var item = timetableActivities.findByUserIdAndEntryKey(userId, entryKey)
                    .orElseGet(TimetableActivityEntity::new);
                item.setUserId(userId);
                item.setEntryKey(entryKey);
                item.setDayOfWeek(date.getDayOfWeek().getValue() - 1);
                item.setActivityDate(date);
                item.setStartTime(truncate(parts[1], 5));
                item.setEndTime(truncate(parts[2], 5));
                item.setKind(truncate(parts[3], 20));
                item.setLabel("Logged " + item.getKind());
                item.setCompletionStatus(truncate(entry.getValue().asString("completed"), 20));
                timetableActivities.save(item);
            }
        }
    }

    private void syncBrowsing(long userId, JsonNode browsing) {
        if (browsing.isMissingNode() || !browsing.isObject()) return;

        var detox = detoxPlans.findByUserId(userId).orElseGet(() -> {
            var created = new DetoxPlanEntity();
            created.setUserId(userId);
            return created;
        });
        if (browsing.path("target").isIntegralNumber()) detox.setDailyTargetMinutes(browsing.path("target").asInt(30));
        if (browsing.hasNonNull("recommendation")) detox.setRecommendationStatus(truncate(browsing.path("recommendation").asString("pending"), 20));
        JsonNode detoxNode = browsing.path("detox");
        if (detoxNode.isObject()) {
            detox.setStepTargetsText(truncateNullable(joinStrings(detoxNode.path("targets")), 100));
            detox.setCompletedStepsText(truncateNullable(joinStrings(detoxNode.path("completed")), 100));
            detox.setPaused(detoxNode.path("paused").asBoolean(false));
        }
        detoxPlans.save(detox);

        JsonNode estimates = browsing.path("estimates");
        if (estimates.isObject()) {
            if (estimates.isEmpty()) {
                for (var summary : dailyUsages.findAllByUserId(userId)) {
                    summary.setEstimatedMinutes(0);
                    if (summary.getPhoneMinutes() == 0 && summary.getSocialMinutes() == 0 && summary.getLearningMinutes() == 0) {
                        dailyUsages.delete(summary);
                    } else {
                        dailyUsages.save(summary);
                    }
                }
            } else {
                for (var entry : estimates.properties()) {
                    LocalDate date = parseDate(entry.getKey());
                    if (date == null || !entry.getValue().isIntegralNumber()) continue;
                    var summary = dailyUsages.findByUserIdAndSummaryDate(userId, date).orElseGet(() -> {
                        var created = new DailyUsageSummaryEntity();
                        created.setUserId(userId);
                        created.setSummaryDate(date);
                        return created;
                    });
                    summary.setEstimatedMinutes(entry.getValue().asInt(0));
                    dailyUsages.save(summary);
                }
            }
        }

        JsonNode apps = browsing.path("apps");
        if (apps.isArray()) {
            List<String> retainedIds = new ArrayList<>();
            for (JsonNode app : apps) {
                String entryId = truncateNullable(app.path("id").asString(null), 64);
                LocalDate date = parseDate(app.path("date").asString(""));
                if (entryId == null || date == null || !app.path("minutes").isIntegralNumber()) continue;
                retainedIds.add(entryId);
                var entity = browserActivities.findByUserIdAndEntryUuid(userId, entryId)
                    .orElseGet(BrowserActivityEntity::new);
                if (entity.getId() != null && !"manual".equals(entity.getSource())) continue;
                entity.setUserId(userId);
                entity.setEntryUuid(entryId);
                entity.setDomainOrApp(truncate(app.path("name").asString("App"), 120));
                entity.setCategory(truncate(app.path("category").asString("Other"), 30));
                entity.setActivityDate(date);
                entity.setDurationMinutes(app.path("minutes").asInt(1));
                entity.setSource("manual");
                browserActivities.save(entity);
            }
            for (var existing : browserActivities.findAllByUserId(userId)) {
                if ("manual".equals(existing.getSource()) && !retainedIds.contains(existing.getEntryUuid())) {
                    browserActivities.delete(existing);
                }
            }
        }
    }

    private void syncDailyUsage(long userId, JsonNode dailyUsage) {
        if (dailyUsage.isMissingNode() || !dailyUsage.isObject()) return;
        JsonNode days = dailyUsage.path("days");
        if (!days.isObject()) return;
        if (days.isEmpty()) {
            for (var summary : dailyUsages.findAllByUserId(userId)) {
                summary.setPhoneMinutes(0);
                summary.setSocialMinutes(0);
                summary.setLearningMinutes(0);
                if (summary.getEstimatedMinutes() == 0) {
                    dailyUsages.delete(summary);
                } else {
                    dailyUsages.save(summary);
                }
            }
            return;
        }
        for (var entry : days.properties()) {
            LocalDate date = parseDate(entry.getKey());
            JsonNode day = entry.getValue();
            if (date == null || !day.isObject()) continue;
            var summary = dailyUsages.findByUserIdAndSummaryDate(userId, date).orElseGet(() -> {
                var created = new DailyUsageSummaryEntity();
                created.setUserId(userId);
                created.setSummaryDate(date);
                return created;
            });
            summary.setPhoneMinutes(day.path("phone").asInt(0));
            summary.setSocialMinutes(day.path("social").asInt(0));
            summary.setLearningMinutes(day.path("learning").asInt(0));
            summary.setSource("manual_daily");
            dailyUsages.save(summary);
        }
    }

    private void syncGames(long userId, JsonNode games) {
        if (games.isMissingNode() || !games.isObject()) return;
        for (var entry : games.properties()) {
            String gameName = truncate(entry.getKey(), 60);
            JsonNode val = entry.getValue();
            if (!val.isObject()) continue;
            var entity = gameResults.findByUserIdAndGameName(userId, gameName).orElseGet(GameResultEntity::new);
            entity.setUserId(userId);
            entity.setGameName(gameName);
            entity.setPlayedCount(val.path("played").asInt(0));
            entity.setBestScore(val.path("best").asInt(0));
            if (val.has("days")) entity.setDaysText(truncateNullable(joinStrings(val.path("days")), 1000));
            JsonNode round = val.path("lastRound");
            if (round.isObject()) {
                entity.setLastRoundAt(parseInstant(round.path("at").asString(null)));
                entity.setLastRoundDay(parseDate(round.path("day").asString("")));
                if (round.path("score").isIntegralNumber()) entity.setLastScore(round.path("score").asInt());
                if (round.path("correct").isIntegralNumber()) entity.setLastCorrect(round.path("correct").asInt());
                if (round.path("answered").isIntegralNumber()) entity.setLastAnswered(round.path("answered").asInt());
                if (round.path("xp").isIntegralNumber()) entity.setLastXp(round.path("xp").asInt());
                if (round.has("concepts")) entity.setConceptsText(truncateNullable(joinStrings(round.path("concepts")), 1000));
                if (round.has("missed")) entity.setMissedText(truncateNullable(joinStrings(round.path("missed")), 1000));
            }
            gameResults.save(entity);
        }
    }

    private void syncProgress(long userId, JsonNode progress) {
        if (progress.isMissingNode() || !progress.isObject()) return;

        JsonNode sessions = progress.path("focusSessions");
        if (sessions.isObject()) {
            for (var entry : sessions.properties()) {
                String sessionKey = truncate(entry.getKey(), 80);
                JsonNode val = entry.getValue();
                LocalDate day = parseDate(val.path("day").asString(""));
                if (day == null || !val.path("minutes").isIntegralNumber()) continue;
                if (focusSessions.findByUserIdAndSessionKey(userId, sessionKey).isPresent()) continue;
                var session = new FocusSessionEntity();
                session.setUserId(userId);
                session.setSessionKey(sessionKey);
                session.setSessionDate(day);
                session.setDurationMinutes(val.path("minutes").asInt(25));
                session.setStatus("completed");
                focusSessions.save(session);
            }
        }

        JsonNode events = progress.path("events");
        if (events.isObject()) {
            for (var entry : events.properties()) {
                String eventKey = truncate(entry.getKey(), 100);
                String eventType = truncate(entry.getValue().asString(""), 30);
                if (eventKey.isEmpty() || eventType.isEmpty()) continue;

                if ("milestone".equals(eventType) && eventKey.startsWith("milestone:")) {
                    String milestoneKey = truncate(eventKey.substring("milestone:".length()), 60);
                    if (!milestoneKey.isEmpty()) {
                        var milestone = milestones.findByUserIdAndMilestoneKey(userId, milestoneKey)
                            .orElseGet(LearningMilestoneEntity::new);
                        milestone.setUserId(userId);
                        milestone.setMilestoneKey(milestoneKey);
                        if (milestone.getId() == null) {
                            milestone.setSourceType("roadmap");
                        }
                        milestone.setStage("completed");
                        milestone.setSaved(true);
                        milestones.save(milestone);
                    }
                }

                if (xpTransactions.findByUserIdAndEventKey(userId, eventKey).isPresent()) continue;

                var tx = new XpTransactionEntity();
                tx.setUserId(userId);
                tx.setEventKey(eventKey);
                tx.setEventType(eventType);
                tx.setXpAmount(XP_REWARDS.getOrDefault(eventType, 0));
                if (sessions.has(eventKey)) {
                    tx.setAwardedDate(parseDate(sessions.path(eventKey).path("day").asString("")));
                } else if (progress.path("milestoneDays").has(eventKey)) {
                    tx.setAwardedDate(parseDate(progress.path("milestoneDays").path(eventKey).asString("")));
                }
                xpTransactions.save(tx);
            }
        }
    }

    private void syncMochi(long userId, JsonNode mochi) {
        if (mochi.isMissingNode() || !mochi.isObject()) return;
        String avatar = truncate(mochi.path("avatar").asString("sprout"), 20);
        long revision = mochi.path("revision").asLong(0);
        JsonNode threads = mochi.path("threads");
        if (!threads.isArray()) return;
        var retainedThreads = new java.util.HashSet<String>();

        for (JsonNode thread : threads) {
            String threadUuid = truncateNullable(thread.path("id").asString(null), 64);
            String title = truncateNullable(thread.path("title").asString(null), 100);
            if (threadUuid == null || title == null) continue;
            retainedThreads.add(threadUuid);

            var conv = conversations.findByUserIdAndThreadUuid(userId, threadUuid)
                .orElseGet(ChatConversationEntity::new);
            conv.setUserId(userId);
            conv.setThreadUuid(threadUuid);
            conv.setChannel("mochi");
            conv.setTitle(title);
            conv.setAvatar(avatar);
            conv.setRevision(revision);
            conv = conversations.save(conv);

            JsonNode msgs = thread.path("messages");
            if (!msgs.isArray()) continue;
            var retainedMessages = new java.util.HashSet<String>();
            for (JsonNode msgNode : msgs) {
                String msgUuid = truncateNullable(msgNode.path("id").asString(null), 64);
                String content = truncateNullable(msgNode.path("text").asString(null), 500);
                if (msgUuid == null || content == null) continue;
                retainedMessages.add(msgUuid);
                var msg = chatMessages.findByConversationIdAndMessageUuid(conv.getId(), msgUuid)
                    .orElseGet(ChatMessageEntity::new);
                msg.setConversationId(conv.getId());
                msg.setUserId(userId);
                msg.setMessageUuid(msgUuid);
                msg.setRole(truncate(msgNode.path("role").asString("user"), 20));
                msg.setContent(content);
                msg.setIntent(truncateNullable(msgNode.path("intent").asString(null), 30));
                msg.setTopic(truncateNullable(msgNode.path("topic").asString(null), 120));
                msg.setHearted(msgNode.path("heart").asBoolean(false));
                Instant at = parseInstant(msgNode.path("at").asString(null));
                msg.setSentAt(at != null ? at : Instant.now());
                chatMessages.save(msg);
            }
            var obsolete = chatMessages.findAllByUserIdAndConversationIdOrderBySentAtAsc(userId, conv.getId())
                .stream().filter(message -> !retainedMessages.contains(message.getMessageUuid())).toList();
            if (!obsolete.isEmpty()) chatMessages.deleteAll(obsolete);
        }
        var removedThreads = conversations.findAllByUserId(userId).stream()
            .filter(conversation -> "mochi".equals(conversation.getChannel()))
            .filter(conversation -> !retainedThreads.contains(conversation.getThreadUuid())).toList();
        if (!removedThreads.isEmpty()) conversations.deleteAll(removedThreads);
    }

    private void syncCompanion(long userId, JsonNode companion) {
        if (companion.isMissingNode() || !companion.isObject()) return;
        JsonNode messages = companion.path("messages");
        if (!messages.isArray()) return;

        String threadUuid = "companion-" + userId;
        if (messages.isEmpty()) {
            conversations.findByUserIdAndThreadUuid(userId, threadUuid).ifPresent(conv ->
                chatMessages.deleteAll(chatMessages.findAllByUserIdAndConversationIdOrderBySentAtAsc(userId, conv.getId()))
            );
            return;
        }
        var conv = conversations.findByUserIdAndThreadUuid(userId, threadUuid).orElseGet(() -> {
            var created = new ChatConversationEntity();
            created.setUserId(userId);
            created.setThreadUuid(threadUuid);
            created.setChannel("companion");
            created.setTitle("Adaptive Companion");
            return conversations.save(created);
        });

        int index = 0;
        for (JsonNode item : messages) {
            String msgUuid = "comp-" + index++;
            String content = truncateNullable(item.path("text").asString(null), 500);
            if (content == null) continue;
            var msg = chatMessages.findByConversationIdAndMessageUuid(conv.getId(), msgUuid)
                .orElseGet(ChatMessageEntity::new);
            msg.setConversationId(conv.getId());
            msg.setUserId(userId);
            msg.setMessageUuid(msgUuid);
            msg.setRole(truncate(item.path("speaker").asString("bot"), 20));
            msg.setContent(content);
            msg.setActionId(truncateNullable(item.path("action").asString(null), 40));
            msg.setSubject(truncateNullable(item.path("subject").asString(null), 160));
            if (msg.getSentAt() == null) msg.setSentAt(Instant.now());
            chatMessages.save(msg);
        }
    }

    @Transactional
    public void reconcileAchievements(long userId) {
        List<XpTransactionEntity> txs = xpTransactions.findAllByUserId(userId);
        int totalXp = txs.stream().mapToInt(XpTransactionEntity::getXpAmount).sum();
        long focusCount = txs.stream().filter(t -> "focus".equals(t.getEventType())).count();
        long gameEventCount = txs.stream().filter(t -> "game".equals(t.getEventType())).count();
        long milestoneCount = txs.stream().filter(t -> "milestone".equals(t.getEventType())).count();
        long offlineCount = txs.stream().filter(t -> "offline".equals(t.getEventType())).count();
        if (focusCount >= 1) unlock(userId, "first_focus", "First Focus");
        if (focusCount >= 3) unlock(userId, "focus_champion", "Focus Champion");
        if (totalXp > 0) unlock(userId, "mindful_beginner", "Mindful Beginner");
        if (gameEventCount >= 1) unlock(userId, "mind_game_explorer", "Mind Game Explorer");
        if (gameEventCount >= 3) unlock(userId, "curious_mind", "Curious Mind");
        if (milestoneCount >= 1) unlock(userId, "career_pathfinder", "Career Pathfinder");
        if (milestoneCount >= 3) unlock(userId, "consistent_learner", "Consistent Learner");
        if (offlineCount >= 1) unlock(userId, "offline_explorer", "Offline Explorer");
    }

    private void unlock(long userId, String code, String title) {
        if (achievements.findByUserIdAndAchievementCode(userId, code).isPresent()) return;
        var entity = new UserAchievementEntity();
        entity.setUserId(userId);
        entity.setAchievementCode(code);
        entity.setTitle(title);
        entity.setUnlockedAt(Instant.now());
        achievements.save(entity);
    }

    private static void applyTimetableSettings(UserProfileEntity entity, JsonNode settings) {
        if (!settings.isObject()) return;
        if (settings.hasNonNull("wake")) entity.setWakeTime(truncate(settings.path("wake").asString("07:00"), 5));
        if (settings.hasNonNull("sleep")) entity.setSleepTime(truncate(settings.path("sleep").asString("22:30"), 5));
        if (settings.path("learning").isIntegralNumber()) entity.setLearningTargetMinutes(settings.path("learning").asInt(20));
        if (settings.path("recreation").isIntegralNumber()) entity.setRecreationTargetMinutes(settings.path("recreation").asInt(30));
        if (settings.path("commute").isIntegralNumber()) entity.setCommuteMinutes(settings.path("commute").asInt(0));
        if (settings.hasNonNull("preferred")) entity.setPreferredPeriod(truncate(settings.path("preferred").asString("afternoon"), 20));
        if (settings.hasNonNull("timeZone")) entity.setTimeZone(truncate(settings.path("timeZone").asString("UTC"), 80));
    }

    private static String joinStrings(JsonNode arrayNode) {
        if (!arrayNode.isArray()) return "";
        List<String> parts = new ArrayList<>();
        for (JsonNode item : arrayNode) {
            if (item.isString() || item.isNumber()) parts.add(item.asString());
        }
        return String.join(",", parts);
    }

    private static LocalDate parseDate(String raw) {
        if (raw == null || !raw.matches("\\d{4}-\\d{2}-\\d{2}")) return null;
        try {
            return LocalDate.parse(raw);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private static Instant parseInstant(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return Instant.parse(raw);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private static String truncate(String value, int max) {
        if (value == null) return "";
        return value.length() <= max ? value : value.substring(0, max);
    }

    private static String truncateNullable(String value, int max) {
        if (value == null || "null".equals(value)) return null;
        return value.length() <= max ? value : value.substring(0, max);
    }

    public static String randomUuid() {
        return UUID.randomUUID().toString();
    }

    public static LocalDate todayUtc() {
        return LocalDate.now(ZoneOffset.UTC);
    }
}
