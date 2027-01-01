package com.mindfulstep.backend.ai;

import java.util.List;
import java.util.Set;

public record MochiChatRequest(String message, List<Turn> history, Profile profile) {
    static final Set<String> INTENTS = Set.of("general", "checkin", "career", "roadmap", "timetable",
        "tutor", "focus", "browsing", "progress", "break");
    static final Set<String> ACTIONS = Set.of("explore-careers", "draft-timetable", "review-roadmap", "plan-focus",
        "take-break", "explain-concept");
    static final Set<String> POSES = Set.of("explaining", "encouraging", "happy", "resting");

    public record Turn(String role, String text) {}

    public record Profile(String preferredName, String experience, List<String> interests, String careerGoal,
                          int completedMilestones, BrowserActivitySummary browserActivity, ProgressSummary progress) {}
    public record BrowserActivitySummary(long activeMinutes, long productiveMinutes,
                                         long recreationalMinutes, long educationalMinutes) {}
    public record ProgressSummary(int focusMinutes, int learningMinutes, int completedTasks, int plannedTasks,
                                  int roadmapCompleted, int roadmapTotal, Integer focusScore,
                                  Integer recreationalMinutes, Integer recreationReductionPercent) {}
}
