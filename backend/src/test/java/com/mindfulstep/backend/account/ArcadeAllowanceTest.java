package com.mindfulstep.backend.account;

import static com.mindfulstep.backend.account.ArcadeAllowance.Action.*;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class ArcadeAllowanceTest {
    private static final LocalDate MONDAY = LocalDate.parse("2026-12-07");
    private static final long MIDNIGHT = 86_400_000;

    @Test
    void sharesOneLeaseAndChargesOnlyActiveTime() {
        var initial = new ArcadeAllowance(MONDAY, 0, null, 0, 0);
        assertThat(initial.advance(MONDAY, 1, MIDNIGHT, "first", false, START).holder()).isNull();
        var started = initial.advance(MONDAY, 1000, MIDNIGHT, "first", true, START);
        var competing = started.advance(MONDAY, 2500, MIDNIGHT, "second", true, START);
        assertThat(competing.holder()).isEqualTo("first");
        assertThat(competing.used()).isEqualTo(1500);
        var stopped = competing.advance(MONDAY, 4000, MIDNIGHT, "first", true, STOP);
        assertThat(stopped.holder()).isNull();
        var resumed = stopped.advance(MONDAY, 30_000, MIDNIGHT, "second", true, START);
        assertThat(resumed.holder()).isEqualTo("second");
        assertThat(resumed.used()).isEqualTo(3000);
        var expired = resumed.advance(MONDAY, 50_000, MIDNIGHT, "second", true, PULSE);
        assertThat(expired.holder()).isNull();
        assertThat(expired.used()).isEqualTo(12_000);
    }

    @Test
    void capsExactlyAndResetsAtMidnight() {
        var almostExhausted = new ArcadeAllowance(MONDAY, ArcadeAllowance.LIMIT - 1250, null, 0, 0);
        var finalLease = almostExhausted.advance(MONDAY, 80_000, MIDNIGHT, "first", true, START);
        assertThat(finalLease.expires()).isEqualTo(81_250);
        var capped = finalLease.advance(MONDAY, 82_000, MIDNIGHT, "second", true, START);
        assertThat(capped.holder()).isNull();
        assertThat(capped.used()).isEqualTo(ArcadeAllowance.LIMIT);
        var nextDay = capped.advance(MONDAY.plusDays(1), MIDNIGHT, MIDNIGHT * 2, "second", false, START);
        assertThat(nextDay.used()).isZero();
        assertThat(nextDay.holder()).isNull();
        var beforeMidnight = new ArcadeAllowance(MONDAY, 0, null, 0, 0)
            .advance(MONDAY, MIDNIGHT - 400, MIDNIGHT, "first", true, START);
        assertThat(beforeMidnight.expires()).isEqualTo(MIDNIGHT);
    }

    @Test
    void requiresAnApprovedGoldenLearningBlockCompletedOnThatDay() {
        var map = JsonMapper.builder().build();
        var plan = map.readTree("""
            {
              "week": [[{"kind":"learning","category":"golden","start":"15:00","end":"15:30"}],[],[],[],[],[],[]],
              "activityLog":{"2026-12-07|15:00|15:30|learning":"completed"}
            }
            """);
        assertThat(ArcadeAllowance.completedStudyMinutes(plan, MONDAY)).isEqualTo(30);
        assertThat(ArcadeAllowance.completedStudyMinutes(plan, MONDAY.plusDays(1))).isZero();
        assertThat(ArcadeAllowance.completedStudyMinutes(plan, MONDAY.plusWeeks(1))).isZero();
        var other = map.readTree(plan.toString().replace("\"golden\"", "\"study\""));
        assertThat(ArcadeAllowance.completedStudyMinutes(other, MONDAY)).isZero();
    }
}
