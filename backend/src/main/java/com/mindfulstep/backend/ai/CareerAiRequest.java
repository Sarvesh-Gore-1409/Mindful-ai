package com.mindfulstep.backend.ai;

import java.util.List;
import java.util.Set;

public record CareerAiRequest(String task, String experience, String education, Set<String> subjects,
    Set<String> interests, Set<String> skills, String aspiration, int weeklyMinutes, String method,
    List<Choice> choices, List<String> concepts) {
    public record Choice(String id, String title, List<String> skills) {}
    public record Result(List<String> careerIds, String emphasis) {}
}
