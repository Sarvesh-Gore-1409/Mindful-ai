package com.mindfulstep.backend.activity;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class BrowserActivityDto {
    private BrowserActivityDto() {}

    static final List<String> CATEGORIES = List.of("educational", "productive", "social-media", "entertainment",
        "communication", "other");

    public enum Period { daily, weekly, monthly }
    record Event(UUID id, String domain, String category, Instant start, Instant end, int milliseconds) {}
    record Receipt(List<UUID> acceptedEventIds, List<UUID> duplicateEventIds, List<UUID> discardedEventIds) {}
    record CategoryChange(String domain, String category) {}
    record Range(LocalDate start, LocalDate end, ZoneId zone, Period period) {
        Instant from() { return start.atStartOfDay(zone).toInstant(); }
        Instant until() { return end.atStartOfDay(zone).toInstant(); }
    }
    public record Totals(long activeMilliseconds, long productiveMilliseconds, long recreationalMilliseconds,
                         long educationalMilliseconds, Map<String, Long> categories) {}
    record Bucket(String key, Totals totals) {}
    record Website(String domain, String category, long activeMilliseconds) {}
    record Usage(String timezone, LocalDate start, LocalDate endExclusive, Totals totals, List<Bucket> buckets) {}
}
