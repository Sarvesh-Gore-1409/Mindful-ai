package com.mindfulstep.backend.timetable;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.mindfulstep.backend.career.CareerTimetableBridge.ActiveCareerPlan;
import com.mindfulstep.backend.career.CareerTimetableBridge.ResourceRef;
import com.mindfulstep.backend.timetable.TimetableModels.*;
import com.mindfulstep.backend.timetable.TimetableScheduler.ScheduleConflictException;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class TimetableSchedulerTest {

    private static final ActiveCareerPlan SOFTWARE_CAREER = new ActiveCareerPlan(
        "software",
        "Software development",
        "software-programming",
        "Programming fundamentals",
        "A working study log with sample data.",
        45,
        "cs50",
        "8mYU621bWLk",
        List.of(new ResourceRef("MIT OpenCourseWare", "Intro CS in Python", "https://ocw.mit.edu/courses/6-0001/", "video"))
    );

    @Test
    void generatesNonOverlappingWeekWithGoldenStudyBlockAndProtectedCommitments() {
        var settings = new SettingsDto(
            "07:00", "22:30", 45, 45, 20, "evening",
            List.of(new CommitmentInput("School hours", "08:30", "15:00", List.of(0, 1, 2, 3, 4))),
            "Software development", "UTC", "cs50", "8mYU621bWLk"
        );
        var routine = new RoutineAnswersInput(
            "Software development", "coding", "beginner", "school",
            "07:00", 25, settings.commitments(), 20, "21:30", 35,
            "selected days",
            List.of(new CoachingSessionInput("Math coaching", "16:00", "17:30", List.of(1, 3), 15)),
            45, false, 45, "evening", 45, 15,
            new PersonalInput(List.of("Walk"), 20, "evening"),
            "20:00", "22:30", "more learning", null
        );

        var outcome = TimetableScheduler.generate(settings, routine, SOFTWARE_CAREER, Map.of(), "2026-12-08", 1, null);
        TimetableScheduler.validateForSave(outcome.settings(), outcome.week());

        assertThat(outcome.week()).hasSize(7);
        for (int day = 0; day < 7; day++) {
            var rows = outcome.week().get(day);
            assertThat(rows).isNotEmpty();
            // Must include Golden Study Block with active career concept & resource
            assertThat(rows).anySatisfy(row -> {
                assertThat(row.category()).isEqualTo("golden");
                assertThat(row.label()).isEqualTo("Golden Study Block");
                assertThat(row.kind()).isEqualTo("learning");
                assertThat(row.learningConcept()).isNotNull();
                assertThat(row.learningConcept().id()).isEqualTo("software-programming");
                assertThat(row.resource()).isNotNull();
            });
            // Weekend (Sat/Sun) has boosted learning duration under "more learning"
            if (day >= 5) {
                var golden = rows.stream().filter(r -> "golden".equals(r.category())).findFirst().orElseThrow();
                int duration = TimetableScheduler.parseClock(golden.end()) - TimetableScheduler.parseClock(golden.start());
                assertThat(duration).isGreaterThanOrEqualTo(60);
            }
        }
    }

    @Test
    void rejectsOverlappingFixedCommitmentsAndSleepIntrusions() {
        var base = new SettingsDto(
            "07:00", "22:00", 45, 30, 0, "afternoon",
            List.of(
                new CommitmentInput("School", "08:00", "14:00", List.of(0)),
                new CommitmentInput("Shift", "13:30", "16:00", List.of(0))
            ),
            null, "UTC", null, null
        );

        assertThatThrownBy(() -> TimetableScheduler.generate(base, null, null, Map.of(), "2026-12-07", 0, null))
            .isInstanceOf(ScheduleConflictException.class)
            .hasMessageContaining("Overlapping commitments");

        var sleepConflict = new SettingsDto(
            "07:00", "22:00", 45, 30, 0, "evening",
            List.of(new CommitmentInput("Late shift", "21:00", "23:00", List.of(0))),
            null, "UTC", null, null
        );
        assertThatThrownBy(() -> TimetableScheduler.generate(sleepConflict, null, null, Map.of(), "2026-12-07", 0, null))
            .isInstanceOf(ScheduleConflictException.class)
            .hasMessageContaining("sleep schedule");
    }

    @Test
    void emitsStructuredWarningsWhenAvailableTimeIsInsufficient() {
        var tight = new SettingsDto(
            "07:00", "22:00", 180, 120, 0, "evening",
            List.of(new CommitmentInput("Full day classes", "07:45", "20:45", List.of(0, 1, 2, 3, 4))),
            "Data analytics", "UTC", "python", null
        );

        var outcome = TimetableScheduler.generate(tight, null, null, Map.of(), "2026-12-07", 0, null);
        assertThat(outcome.sufficientTime()).isFalse();
        assertThat(outcome.warnings()).anyMatch(w -> "golden".equals(w.category()) && w.scheduled() < w.requested());
        // Still validates cleanly with zero overlaps despite tight daylight
        TimetableScheduler.validateForSave(outcome.settings(), outcome.week());
    }

    @Test
    void parsesNaturalLanguageReschedulingInstructions() {
        var base = new SettingsDto("07:00", "22:30", 45, 60, 0, "afternoon", List.of(), "Coding", "UTC", null, null);
        var updated = TimetableScheduler.applyInstruction(
            "Move my Golden Study Block to early morning for 60 minutes and reduce scrolling to 25 minutes",
            base, null
        );
        assertThat(updated.period()).isEqualTo("early morning");
        assertThat(updated.career()).isEqualTo(60);
        assertThat(updated.browsing()).isEqualTo(25);
    }
}
