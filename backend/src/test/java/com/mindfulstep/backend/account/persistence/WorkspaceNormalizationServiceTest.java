package com.mindfulstep.backend.account.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.ObjectMapper;

class WorkspaceNormalizationServiceTest {

    private final ObjectMapper json = new ObjectMapper();
    private UserProfileRepository profiles;
    private CareerGoalRepository careerGoals;
    private LearningMilestoneRepository milestones;
    private TimetableActivityRepository timetableActivities;
    private ChatConversationRepository conversations;
    private ChatMessageRepository chatMessages;
    private BrowserActivityRepository browserActivities;
    private DailyUsageSummaryRepository dailyUsages;
    private FocusSessionRepository focusSessions;
    private GameResultRepository gameResults;
    private XpTransactionRepository xpTransactions;
    private UserAchievementRepository achievements;
    private UserConsentRepository consents;
    private DetoxPlanRepository detoxPlans;
    private WorkspaceNormalizationService service;

    @BeforeEach
    void setUp() {
        profiles = mock(UserProfileRepository.class);
        careerGoals = mock(CareerGoalRepository.class);
        milestones = mock(LearningMilestoneRepository.class);
        timetableActivities = mock(TimetableActivityRepository.class);
        conversations = mock(ChatConversationRepository.class);
        chatMessages = mock(ChatMessageRepository.class);
        browserActivities = mock(BrowserActivityRepository.class);
        dailyUsages = mock(DailyUsageSummaryRepository.class);
        focusSessions = mock(FocusSessionRepository.class);
        gameResults = mock(GameResultRepository.class);
        xpTransactions = mock(XpTransactionRepository.class);
        achievements = mock(UserAchievementRepository.class);
        consents = mock(UserConsentRepository.class);
        detoxPlans = mock(DetoxPlanRepository.class);

        when(profiles.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(consents.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(careerGoals.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(milestones.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(timetableActivities.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(conversations.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(chatMessages.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(browserActivities.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(dailyUsages.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(focusSessions.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(gameResults.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(xpTransactions.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(achievements.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(detoxPlans.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service = new WorkspaceNormalizationService(
            profiles, careerGoals, milestones, timetableActivities, conversations,
            chatMessages, browserActivities, dailyUsages, focusSessions, gameResults,
            xpTransactions, achievements, consents, detoxPlans
        );
    }

    @Test
    void migratesAllWorkspaceSectionsAndUnlocksEarnedAchievements() throws Exception {
        var workspace = json.readTree("""
            {
              "profile": {
                "cohort": "student",
                "path": "software",
                "reminders": true,
                "genZJourney": {
                  "step": 10,
                  "paused": false,
                  "approved": true,
                  "estimated": 120,
                  "appearance": "peach",
                  "petSkin": "sage",
                  "careerNotes": { "style": "hands-on", "shortGoal": "Java", "longGoal": "Backend" },
                  "concepts": { "swe-1": { "stage": "completed", "saved": true } },
                  "privacy": { "consent": true, "paused": false, "excluded": ["bank.example"] },
                  "chat": [{ "role": "Mira", "content": "Hello!", "actionId": "career" }]
                }
              },
              "timetable": {
                "settings": { "wake": "07:00", "sleep": "22:30", "learning": 30, "recreation": 30, "commute": 15, "preferred": "morning", "timeZone": "UTC", "commitments": [] },
                "week": [[{ "label": "Golden Study Block", "start": "08:00", "end": "08:30", "kind": "learning", "category": "golden" }], [], [], [], [], [], []],
                "activityLog": { "2026-12-07|08:00|08:30|learning": "completed" },
                "reschedules": { "2026-12-07": 1 }
              },
              "browsing": {
                "target": 25,
                "recommendation": "accepted",
                "estimates": { "2026-12-07": 20 },
                "apps": [{ "id": "11111111-1111-1111-1111-111111111111", "name": "YouTube", "date": "2026-12-07", "category": "Entertainment", "minutes": 15 }],
                "detox": { "targets": [30, 25, 20], "completed": [0], "paused": false }
              },
              "dailyUsage": { "days": { "2026-12-07": { "phone": 60, "social": 20, "learning": 40 } } },
              "games": {
                "Logic Master": {
                  "played": 2,
                  "best": 90,
                  "days": ["2026-12-07"],
                  "lastRound": { "at": "2026-12-07T10:00:00Z", "day": "2026-12-07", "score": 90, "correct": 9, "answered": 10, "concepts": ["Logic"], "xp": 20 }
                }
              },
              "progress": {
                "events": { "focus:1": "focus", "game:logic-master": "game", "milestone:swe-1": "milestone" },
                "focusSessions": { "focus:1": { "day": "2026-12-07", "minutes": 25 } }
              },
              "mochi": {
                "avatar": "star",
                "revision": 2,
                "threads": [{
                  "id": "22222222-2222-2222-2222-222222222222",
                  "title": "Study Plan",
                  "messages": [{ "id": "33333333-3333-3333-3333-333333333333", "role": "user", "text": "Hi Mochi", "at": "2026-12-07T10:00:00Z" }]
                }]
              }
            }
            """);

        var savedTx = new XpTransactionEntity();
        savedTx.setUserId(42L);
        savedTx.setEventKey("focus:1");
        savedTx.setEventType("focus");
        savedTx.setXpAmount(25);
        when(xpTransactions.findAllByUserId(42L)).thenReturn(List.of(savedTx));

        service.migrateFullWorkspace(42L, "genZ", Instant.now(), workspace);

        verify(profiles, atLeastOnce()).save(any());
        verify(consents, atLeastOnce()).save(any());
        verify(careerGoals).save(any());
        verify(milestones, atLeastOnce()).save(any());
        verify(timetableActivities, atLeastOnce()).save(any());
        verify(conversations, atLeastOnce()).save(any());
        verify(chatMessages, atLeastOnce()).save(any());
        verify(browserActivities).save(any());
        verify(dailyUsages, atLeastOnce()).save(any());
        verify(detoxPlans, atLeastOnce()).save(any());
        verify(gameResults).save(any());
        verify(focusSessions).save(any());

        ArgumentCaptor<XpTransactionEntity> txCaptor = ArgumentCaptor.forClass(XpTransactionEntity.class);
        verify(xpTransactions, atLeastOnce()).save(txCaptor.capture());
        assertThat(txCaptor.getAllValues()).extracting(XpTransactionEntity::getUserId).containsOnly(42L);
        verify(achievements, atLeastOnce()).save(any());
    }

    @Test
    void preventsClientProgressFromCreatingFocusOrXpTransactions() throws Exception {
        var existing = new XpTransactionEntity();
        existing.setUserId(7L);
        existing.setEventKey("focus:1");
        existing.setEventType("focus");
        existing.setXpAmount(25);
        when(xpTransactions.findByUserIdAndEventKey(7L, "focus:1")).thenReturn(Optional.of(existing));
        when(xpTransactions.findAllByUserId(7L)).thenReturn(List.of(existing));
        when(achievements.findByUserIdAndAchievementCode(anyLong(), anyString())).thenReturn(Optional.of(new UserAchievementEntity()));

        var progress = json.readTree("""
            {"events":{"focus:1":"focus"},"focusSessions":{"focus:1":{"day":"2026-12-07","minutes":25}}}
            """);
        service.syncSection(7L, "genZ", Instant.now(), "progress", progress);

        verify(xpTransactions, never()).save(any());
        verify(focusSessions, never()).save(any());
    }

    @Test
    void ignoresClientPrivacyFlagsInOrdinaryProfileWritesAndHandlesCompanionReset() throws Exception {
        var profile = json.readTree("""
            {
              "cohort": "professional",
              "path": "data",
              "reminders": true,
              "privacy": { "consent": true, "paused": false, "excluded": ["work.example"] }
            }
            """);
        service.syncSection(15L, "millennial", Instant.now(), "profile", profile);

        ArgumentCaptor<UserConsentEntity> consentCaptor = ArgumentCaptor.forClass(UserConsentEntity.class);
        verify(consents, atLeastOnce()).save(consentCaptor.capture());
        var lastConsent = consentCaptor.getValue();
        assertThat(lastConsent.isConsentGranted()).isFalse();
        assertThat(lastConsent.isTrackingPaused()).isTrue();
        assertThat(lastConsent.getExcludedDomainsText()).isNull();

        var progress = json.readTree("""
            {
              "events": { "milestone:data-0": "milestone" },
              "milestoneDays": { "milestone:data-0": "2026-12-07" }
            }
            """);
        service.syncSection(15L, "millennial", Instant.now(), "progress", progress);

        verify(milestones, never()).save(any());

        var conv = new ChatConversationEntity();
        conv.setUserId(15L);
        conv.setThreadUuid("companion-15");
        when(conversations.findByUserIdAndThreadUuid(15L, "companion-15")).thenReturn(Optional.of(conv));
        var msg = new ChatMessageEntity();
        when(chatMessages.findAllByUserIdAndConversationIdOrderBySentAtAsc(15L, null)).thenReturn(List.of(msg));

        service.syncSection(15L, "millennial", Instant.now(), "companion", json.readTree("{\"messages\":[]}"));
        verify(chatMessages).deleteAll(List.of(msg));

        var usage = new DailyUsageSummaryEntity();
        usage.setUserId(15L);
        usage.setSummaryDate(java.time.LocalDate.of(2026, 12, 7));
        usage.setEstimatedMinutes(25);
        when(dailyUsages.findAllByUserId(15L)).thenReturn(List.of(usage));
        service.syncSection(15L, "millennial", Instant.now(), "browsing", json.readTree("{\"estimates\":{},\"apps\":[]}"));
        verify(dailyUsages).delete(usage);
    }
}
