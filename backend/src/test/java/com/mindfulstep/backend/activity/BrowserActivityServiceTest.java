package com.mindfulstep.backend.activity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

import com.mindfulstep.backend.activity.BrowserActivityDto.Event;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class BrowserActivityServiceTest {
    private final BrowserActivityJdbcRepository repository = mock(BrowserActivityJdbcRepository.class);
    private final BrowserActivityService service = new BrowserActivityService(repository, new ActivityAggregationService());

    @Test
    void acceptsBatchDeduplicatesIdsAndReturnsAcknowledgementLists() {
        Instant now = Instant.now();
        when(repository.consent(7)).thenReturn(Optional.of(new BrowserActivityJdbcRepository.Consent(true, false,
            now.minusSeconds(120), null, "")));
        when(repository.exists(7, UUID.fromString("287dad87-5133-48e6-86cf-2ca1e902d372"))).thenReturn(false);
        var raw = new BrowserActivityService.RawEvent("287dad87-5133-48e6-86cf-2ca1e902d372", "learn.example.org",
            "educational", now.minusSeconds(30).toString(), now.minusSeconds(10).toString(), 20_000L);

        var receipt = service.synchronize(7, List.of(raw, raw));

        assertThat(receipt.acceptedEventIds()).containsExactly(UUID.fromString(raw.eventId()));
        assertThat(receipt.duplicateEventIds()).containsExactly(UUID.fromString(raw.eventId()));
        assertThat(receipt.discardedEventIds()).isEmpty();
        verify(repository).save(eq(7L), anyList());
    }

    @Test
    void rejectsSubmissionsWhenConsentIsWithdrawnOrPaused() {
        Instant now = Instant.now();
        when(repository.consent(7)).thenReturn(Optional.of(new BrowserActivityJdbcRepository.Consent(false, true,
            now.minusSeconds(120), null, "")));
        var raw = new BrowserActivityService.RawEvent(UUID.randomUUID().toString(), "learn.example.org", "educational",
            now.minusSeconds(20).toString(), now.minusSeconds(10).toString(), 10_000L);

        assertThatThrownBy(() -> service.synchronize(7, List.of(raw)))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("consent");
        verify(repository, never()).save(anyLong(), anyList());
    }

    @Test
    void discardsExcludedDomainsAndOverlappingUsageCountsOnlyOnce() {
        Instant now = Instant.now();
        when(repository.consent(7)).thenReturn(Optional.of(new BrowserActivityJdbcRepository.Consent(true, false,
            now.minusSeconds(120), null, "private.example.com")));
        when(repository.exists(eq(7L), any())).thenReturn(false);
        var excluded = new BrowserActivityService.RawEvent(UUID.randomUUID().toString(), "mail.private.example.com",
            "communication", now.minusSeconds(20).toString(), now.minusSeconds(10).toString(), 10_000L);
        var receipt = service.synchronize(7, List.of(excluded));
        assertThat(receipt.discardedEventIds()).containsExactly(UUID.fromString(excluded.eventId()));
        verify(repository, never()).save(anyLong(), anyList());

        LocalDate day = LocalDate.now(ZoneId.of("UTC"));
        Instant start = day.atStartOfDay(ZoneId.of("UTC")).toInstant();
        var first = new Event(UUID.randomUUID(), "learn.example.org", "educational", start, start.plusSeconds(30), 30_000);
        var overlap = new Event(UUID.randomUUID(), "video.example.org", "entertainment", start.plusSeconds(15), start.plusSeconds(45), 30_000);
        var report = new ActivityAggregationService().summarize(
            new BrowserActivityDto.Range(day, day.plusDays(1), ZoneId.of("UTC"), BrowserActivityDto.Period.daily),
            List.of(first, overlap), Map.of());
        assertThat(report.totals().activeMilliseconds()).isEqualTo(45_000);
        assertThat(report.totals().educationalMilliseconds()).isEqualTo(30_000);
        assertThat(report.totals().recreationalMilliseconds()).isEqualTo(15_000);
    }
}
