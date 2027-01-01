package com.mindfulstep.backend.ai;

import java.util.List;

public record TimetableAiRequest(
    String experience,
    String goal,
    String careerTitle,
    String conceptTitle,
    int requestedLearningMinutes,
    int requestedRecreationMinutes,
    int availableWeekdayMinutes,
    int availableWeekendMinutes,
    String currentPreferred,
    List<String> candidatePeriods,
    boolean hasExam
) {
    public record Result(String preferred, String explanation, String focusNote) {}
}
