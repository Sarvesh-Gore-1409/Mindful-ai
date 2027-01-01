package com.mindfulstep.backend.resources;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

final class ResourceModels {
    private ResourceModels() {}

    enum Kind { video, course }
    enum Objective { learn, practice, revise }

    record Criteria(String careerId, String conceptId, String topicTitle, String level, String language, int minutes, Objective objective) {}
    record Topic(String careerId, String conceptId, String title, String level, String learningObjective) {}
    record Video(String id, String title, String channel, int durationSeconds, String thumbnail, String url,
                 String language, String learningObjective) {
        Video withObjective(String objective) {
            return new Video(id, title, channel, durationSeconds, thumbnail, url, language, objective);
        }
    }
    record Course(String id, String title, String provider, String url, String method, String language,
                  String access, String certification) {}
    record VideoView(Topic topic, int availableMinutes, int practiceMinutes, String source, List<Video> videos,
                     List<Course> fallbackCourses) {}
    record CourseView(Topic topic, List<Course> courses) {}
    record SavedRow(UUID id, Kind kind, String key, Instant savedAt, Instant completedAt) {}
    record SavedView(UUID id, Kind kind, String key, String url, String title, String provider, Video video, Course course,
                     Instant savedAt, Instant completedAt) {}

    record Selection(@NotNull Kind kind, @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{1,64}") String resourceId,
                     @NotBlank @Size(max = 254) String accountEmail) {}
    record Completion(@NotNull Boolean completed, @NotBlank @Size(max = 254) String accountEmail) {}
    record Attachment(@NotNull Kind kind, @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{1,64}") String resourceId,
                      @Size(max = 64) @Pattern(regexp = "[a-z0-9-]+") String conceptId,
                      @NotBlank @Pattern(regexp = "d[0-6]-i[0-9]{1,2}") String slotKey,
                      @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String start,
                      @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String end,
                      @Size(max = 300) String previousResourceUrl,
                      @AssertTrue boolean confirmed, @NotBlank @Size(max = 254) String accountEmail) {}
}
