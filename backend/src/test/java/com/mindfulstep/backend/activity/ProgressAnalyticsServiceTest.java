package com.mindfulstep.backend.activity;

import static org.assertj.core.api.Assertions.assertThat;
import static com.mindfulstep.backend.activity.ProgressAnalyticsService.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class ProgressAnalyticsServiceTest {
    @Test
    void combinesWeightsOnlyWhenMultipleComponentsHaveEvidence() {
        var missing = new Component("Timetable", 20, null, "");
        var focus = new Component("Focus", 35, 50, "");
        var learning = new Component("Learning", 30, 100, "");
        assertThat(weighted(List.of(missing, focus)).value()).isNull();
        assertThat(weighted(List.of(missing, focus, learning)).value()).isEqualTo(73);
        assertThat(weighted(List.of(missing, focus, learning)).components()).contains(missing);
    }

    @Test
    void learningIntervalsOverlapOnlyOnce() {
        assertThat(unionMinutes(List.of(task("09:15", "10:30"), task("11:00", "11:15"),
            task("09:00", "10:00"), task("08:00", "07:00")))).isEqualTo(105);
    }

    @Test
    void percentageChangesNeedARealNonzeroBaseline() {
        assertThat(change(null, 20.0, false)).isNull();
        assertThat(change(0.0, 20.0, false)).isNull();
        assertThat(change(20.0, null, false)).isNull();
        assertThat(change(20.0, 30.0, false)).isEqualTo(50);
        assertThat(change(20.0, 10.0, true)).isEqualTo(50);
    }

    private static ProgressAnalyticsRepository.Task task(String from, String to) {
        return new ProgressAnalyticsRepository.Task(LocalDate.of(2026, 12, 9),
            LocalTime.parse(from), LocalTime.parse(to), "learning", "completed", 2);
    }
}
