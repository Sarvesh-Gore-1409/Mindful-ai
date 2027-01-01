package com.mindfulstep.backend.career;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

final class CareerModels {
    private CareerModels() {}

    enum Education { school, secondary, diploma, undergraduate, postgraduate, unspecified }
    enum Method { video, reading, practice }
    enum Progress { not_started, in_progress, completed }

    record Questionnaire(@NotNull Education education, @NotNull @Size(max = 7) Set<@NotBlank String> subjects,
                         @NotNull @Size(max = 5) Set<@NotBlank String> interests,
                         @NotNull @Size(max = 20) Set<@NotBlank String> skills,
                         @NotBlank String aspiration, @Min(15) @Max(1200) int weeklyMinutes,
                         @NotNull Method method) {}

    record Recommend(@NotNull @Valid Questionnaire questionnaire, boolean useGemini,
                     @NotBlank @Size(max = 254) String accountEmail) {}

    record Select(@NotBlank @Pattern(regexp = "[a-z-]{1,30}") String careerId,
                  @Pattern(regexp = "[a-z-]{1,30}") String previousCareerId,
                  @AssertTrue boolean confirmed, @NotBlank @Size(max = 254) String accountEmail) {}

    record Generate(@NotBlank @Pattern(regexp = "[a-z-]{1,30}") String careerId, boolean useGemini,
                    @NotBlank @Size(max = 254) String accountEmail) {}

    record ProgressChange(@NotNull Progress status, @NotBlank @Size(max = 254) String accountEmail) {}

    record Resource(String provider, String title, String url, Method method) {}
    record Assessment(String question, String answer) {}
    record Concept(String id, String title, String level, String preparation, String exercise,
                   Assessment assessment, List<Resource> resources, String milestone, int baseMinutes,
                   List<String> prerequisiteIds) {}
    record Path(String id, String title, String area, Set<String> subjects, List<String> skills,
                List<String> degrees, List<Concept> concepts) {}
    record Option(String id, String title) {}
    record Degree(String field, String route, String eligibility, String status) {}
    record Recommendation(String id, String title, String suitability, List<String> skills, List<String> gaps,
                          String qualifications, List<Degree> degrees, List<Resource> resources, String project) {}
    record Lesson(Concept concept, int estimatedMinutes, int sessions, boolean review, Progress status,
                  Instant completedAt) {
        Lesson withStatus(Progress next) {
            Instant date = completedAt;
            if (date == null && status != Progress.completed && next == Progress.completed) date = Instant.now();
            return new Lesson(concept, estimatedMinutes, sessions, review, next, date);
        }
    }
    record Roadmap(String careerId, String title, int weeklyMinutes, int sessionMinutes,
                   String method, String emphasis, int estimatedWeeks, List<Lesson> lessons, String source) {}
    record State(Questionnaire questionnaire, String selectedCareerId, List<Recommendation> recommendations,
                 String recommendationSource, Map<String, Roadmap> roadmaps) {
        static State empty() {
            return new State(null, null, List.of(), null, Map.of());
        }
        State recommended(Questionnaire answers, List<Recommendation> results, String source) {
            return new State(answers, selectedCareerId, results, source, roadmaps);
        }
        State selected(String careerId) {
            return new State(questionnaire, careerId, recommendations, recommendationSource, roadmaps);
        }
        State withRoadmap(Roadmap roadmap) {
            var saved = new java.util.HashMap<>(roadmaps);
            saved.put(roadmap.careerId(), roadmap);
            return new State(questionnaire, selectedCareerId, recommendations, recommendationSource, Map.copyOf(saved));
        }
    }
    record Guidance(Questionnaire questionnaire, String selectedCareerId, List<Recommendation> recommendations,
                    String recommendationSource, Roadmap roadmap, List<Option> careers, List<String> skills) {}
}
