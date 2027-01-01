package com.mindfulstep.backend.activity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

import com.mindfulstep.backend.ai.AiServiceClient;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class DetoxServiceTest {
    @Test
    void targetUsesOverlapClippedMeasuredRecreationAndHonorsPauseAndExclusions() {
        var activity = mock(BrowserActivityJdbcRepository.class);
        var detox = mock(DetoxRepository.class);
        var service = new DetoxService(activity, new ActivityAggregationService(), detox, mock(AiServiceClient.class));
        long user = 1L;
        Instant now = Instant.parse("2026-12-08T12:00:00Z");
        ZoneId zone = ZoneId.of("Asia/Kolkata");
        var today = now.atZone(zone).toLocalDate();
        when(activity.consent(user, true)).thenReturn(Optional.of(
            new BrowserActivityJdbcRepository.Consent(true, false, now.minusSeconds(1000), null, "private.example.org")));
        when(detox.plan(user, true)).thenReturn(Optional.of(
            new DetoxRepository.Plan(today, zone, List.of(1, 1, 1), false, null)));
        when(activity.categories(user)).thenReturn(Map.of("learning.example.org", "educational"));
        var first = event("fun.example.org", now.minusSeconds(90));
        var overlapping = event("fun.example.org", now.minusSeconds(75));
        var excluded = event("private.example.org", now.minusSeconds(43));
        var education = event("learning.example.org", now.minusSeconds(43));
        var later = event("fun.example.org", now.minusSeconds(43));
        var from = today.atStartOfDay(zone).toInstant();
        var until = today.plusDays(1).atStartOfDay(zone).toInstant();
        when(activity.read(user, from, until)).thenReturn(List.of(first, overlapping, excluded, education),
            List.of(first, overlapping, later));
        assertThat(service.reminder(user, "private.example.org", "entertainment", now).reason()).isNull();
        assertThat(service.reminder(user, "learning.example.org", "entertainment", now).reason()).isNull();
        assertThat(service.reminder(user, "fun.example.org", "entertainment", now).reason()).isNull();
        assertThat(service.reminder(user, "fun.example.org", "entertainment", now).reason()).isEqualTo("limit");
        verify(detox).markReminder(user, now);
        when(detox.plan(user, true)).thenReturn(Optional.of(
            new DetoxRepository.Plan(today, zone, List.of(1, 1, 1), true, null)));
        assertThat(service.reminder(user, "fun.example.org", "entertainment", now).reason()).isNull();
        verify(activity, times(2)).read(user, from, until);
    }

    private static BrowserActivityDto.Event event(String domain, Instant start) {
        return new BrowserActivityDto.Event(UUID.randomUUID(), domain, "entertainment", start,
            start.plusSeconds(30), 30_000);
    }
}
