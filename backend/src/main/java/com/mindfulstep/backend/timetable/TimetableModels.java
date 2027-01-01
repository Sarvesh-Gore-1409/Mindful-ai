package com.mindfulstep.backend.timetable;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;

public final class TimetableModels {
    private TimetableModels() {}

    public record ConceptRef(
        @NotBlank @Pattern(regexp = "[a-z0-9-]{1,64}") String id,
        @NotBlank @Size(max = 90) String title
    ) {}

    public record ResourceRef(
        @NotBlank @Size(max = 80) String provider,
        @NotBlank @Size(max = 160) String title,
        @NotBlank @Size(max = 300) String url,
        @Size(max = 20) String method
    ) {}

    public record CommitmentInput(
        @NotBlank @Size(max = 90) String label,
        @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String start,
        @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String end,
        @NotNull @Size(min = 1, max = 7) List<@Min(0) @Max(6) Integer> days
    ) {}

    public record CoachingSessionInput(
        @NotBlank @Size(max = 70) String label,
        @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String start,
        @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String end,
        @NotNull @Size(min = 1, max = 7) List<@Min(0) @Max(6) Integer> days,
        @Min(0) @Max(120) int travel
    ) {}

    public record PersonalInput(
        @NotNull @Size(max = 6) List<@NotBlank @Size(max = 30) String> labels,
        @Min(0) @Max(240) int minutes,
        @Size(max = 30) String period
    ) {}

    public record WeekendMinutesInput(
        @Min(0) @Max(240) int saturday,
        @Min(0) @Max(240) int sunday
    ) {}

    public record SettingsDto(
        @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String wake,
        @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String sleep,
        @Min(0) @Max(240) int learning,
        @Min(0) @Max(240) int recreation,
        @Min(0) @Max(180) int commute,
        @NotBlank @Pattern(regexp = "morning|afternoon|evening") String preferred,
        @NotNull @Size(max = 14) List<@Valid CommitmentInput> commitments,
        @Size(max = 80) String goal,
        @Size(max = 80) String timeZone,
        @Pattern(regexp = "cs50|python|mlcc|wai|godot|keyframes|mdn|cisa") String learningCourse,
        @Pattern(regexp = "[A-Za-z0-9_-]{11}") String learningVideo
    ) {}

    public record RoutineAnswersInput(
        @Size(max = 80) String goal,
        @Size(max = 160) String interests,
        @Size(max = 30) String level,
        @Size(max = 30) String status,
        @Pattern(regexp = "|(?:[01]\\d|2[0-3]):[0-5]\\d") String wake,
        @Min(0) @Max(240) Integer morning,
        @Size(max = 6) List<@Valid CommitmentInput> commitments,
        @Min(0) @Max(180) Integer commute,
        @Pattern(regexp = "|(?:[01]\\d|2[0-3]):[0-5]\\d") String home,
        @Min(0) @Max(240) Integer lunch,
        @Size(max = 30) String coaching,
        @Size(max = 6) List<@Valid CoachingSessionInput> sessions,
        @Min(0) @Max(240) Integer study,
        Boolean exam,
        @Min(0) @Max(240) Integer career,
        @Size(max = 30) String period,
        @Min(0) @Max(240) Integer browsing,
        @Min(0) @Max(30) Integer game,
        @Valid PersonalInput personal,
        @Pattern(regexp = "|(?:[01]\\d|2[0-3]):[0-5]\\d") String dinner,
        @Pattern(regexp = "|(?:[01]\\d|2[0-3]):[0-5]\\d") String sleep,
        @Size(max = 30) String weekend,
        @Valid WeekendMinutesInput weekendMinutes
    ) {}

    public record ActivityDto(
        String activityId,
        String slotKey,
        @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String start,
        @NotBlank @Pattern(regexp = "(?:[01]\\d|2[0-3]):[0-5]\\d") String end,
        @NotBlank @Size(max = 90) String label,
        @NotBlank @Pattern(regexp = "commitment|learning|recreation|routine") String kind,
        @Size(max = 20) String category,
        @Valid ConceptRef learningConcept,
        @Valid ResourceRef resource,
        @Size(max = 20) String status
    ) {}

    public record WarningDto(
        int day,
        String category,
        int requested,
        int scheduled,
        String reason
    ) {}

    public record GoldenRecommendation(
        String careerId,
        String careerTitle,
        String conceptId,
        String conceptTitle,
        String milestone,
        String preferredPeriod,
        int recommendedMinutes,
        String learningCourse,
        String learningVideo,
        List<ResourceRef> resources,
        String reason
    ) {}

    public record GenerateRequest(
        @NotBlank @Size(max = 254) String accountEmail,
        @Valid SettingsDto settings,
        @Valid RoutineAnswersInput routineAnswers,
        @Pattern(regexp = "morning|afternoon|evening") String preferred,
        Boolean preserveCompleted,
        Boolean useGemini
    ) {}

    public record RegenerateRequest(
        @NotBlank @Size(max = 254) String accountEmail,
        @Size(max = 400) String instruction,
        @Pattern(regexp = "morning|afternoon|evening") String preferred,
        @Min(0) @Max(240) Integer learning,
        @Min(0) @Max(240) Integer recreation,
        @Min(0) @Max(30) Integer game,
        @Min(0) @Max(240) Integer study,
        @Size(max = 30) String weekend,
        @Valid WeekendMinutesInput weekendMinutes,
        @Valid RoutineAnswersInput routineAnswers,
        @Valid SettingsDto settings,
        Boolean preserveCompleted,
        Boolean useGemini
    ) {}

    public record SaveRequest(
        @NotBlank @Size(max = 254) String accountEmail,
        boolean confirmed,
        @NotNull @Valid SettingsDto settings,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Size(max = 55) List<@Valid ActivityDto>> week,
        Map<@NotBlank String, @NotBlank String> activityLog,
        Map<@NotBlank String, @Min(1) @Max(10000) Integer> reschedules,
        @Valid RoutineAnswersInput routineAnswers,
        Boolean trackReschedule
    ) {}

    public record StatusUpdateRequest(
        @NotBlank @Size(max = 254) String accountEmail,
        @NotBlank @Pattern(regexp = "completed|skipped|scheduled") String status,
        @Pattern(regexp = "(?:[0-9]{4}-[0-9]{2}-[0-9]{2})?") String date
    ) {}

    public record TimetableResponse(
        String experience,
        boolean approved,
        boolean draft,
        boolean requiresConfirmation,
        boolean sufficientTime,
        SettingsDto settings,
        List<List<ActivityDto>> week,
        Map<String, String> activityLog,
        Map<String, Integer> reschedules,
        List<WarningDto> warnings,
        GoldenRecommendation goldenRecommendation,
        String explanation,
        String focusNote,
        String aiSource
    ) {}
}
