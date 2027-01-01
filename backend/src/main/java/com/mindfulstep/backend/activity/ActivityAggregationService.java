package com.mindfulstep.backend.activity;

import static com.mindfulstep.backend.activity.BrowserActivityDto.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
class ActivityAggregationService {
    private static final DateTimeFormatter HOURLY = DateTimeFormatter.ofPattern("HH:mm XXX");
    record Report(Totals totals, List<Bucket> buckets, List<Website> websites) {}

    Report summarize(Range range, List<Event> ordered, Map<String, String> overrides) {
        Instant coveredThrough = range.from();
        Instant until = range.until();
        Map<String, Counter> byTime = new LinkedHashMap<>();
        Map<String, Map<String, Long>> byWebsite = new HashMap<>();
        Counter totals = new Counter();
        for (Event event : ordered) {
            Instant start = event.start().isAfter(coveredThrough) ? event.start() : coveredThrough;
            Instant end = event.end().isBefore(until) ? event.end() : until;
            if (!end.isAfter(start)) continue;
            String category = category(event.domain(), event.category(), overrides);
            long milliseconds = end.toEpochMilli() - start.toEpochMilli();
            totals.add(category, milliseconds);
            byWebsite.computeIfAbsent(event.domain(), domain -> new HashMap<>()).merge(category, milliseconds, Long::sum);
            while (start.isBefore(end)) {
                ZonedDateTime local = start.atZone(range.zone());
                Instant boundary;
                String key;
                if (range.period() == Period.daily) {
                    key = HOURLY.format(local.truncatedTo(ChronoUnit.HOURS));
                    boundary = local.toLocalDateTime().truncatedTo(ChronoUnit.HOURS).plusHours(1)
                        .toInstant(local.getOffset());
                    var transition = range.zone().getRules().nextTransition(start);
                    if (transition != null && transition.getInstant().isBefore(boundary)) boundary = transition.getInstant();
                } else {
                    key = local.toLocalDate().toString();
                    boundary = local.toLocalDate().plusDays(1).atStartOfDay(range.zone()).toInstant();
                }
                Instant cut = boundary.isBefore(end) ? boundary : end;
                byTime.computeIfAbsent(key, label -> new Counter()).add(category, cut.toEpochMilli() - start.toEpochMilli());
                start = cut;
            }
            coveredThrough = end;
        }
        if (range.period() != Period.daily && !byTime.isEmpty()) {
            Map<String, Counter> days = new LinkedHashMap<>();
            for (LocalDate day = range.start(); day.isBefore(range.end()); day = day.plusDays(1)) {
                days.put(day.toString(), byTime.getOrDefault(day.toString(), new Counter()));
            }
            byTime = days;
        }
        var buckets = new ArrayList<Bucket>();
        byTime.forEach((key, value) -> buckets.add(new Bucket(key, value.result())));
        var websites = byWebsite.entrySet().stream().map(site -> {
            var dominant = site.getValue().entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .findFirst().orElseThrow();
            return new Website(site.getKey(), dominant.getKey(), site.getValue().values().stream().mapToLong(Long::longValue).sum());
        }).sorted(Comparator.comparingLong(Website::activeMilliseconds).reversed().thenComparing(Website::domain)).limit(20).toList();
        return new Report(totals.result(), List.copyOf(buckets), websites);
    }

    static String category(String domain, String fallback, Map<String, String> overrides) {
        String parent = domain;
        while (true) {
            String category = overrides.get(parent);
            if (category != null) return category;
            int dot = parent.indexOf('.');
            if (dot < 0) return fallback;
            parent = parent.substring(dot + 1);
        }
    }

    private static class Counter {
        private final Map<String, Long> counts = new LinkedHashMap<>();
        void add(String category, long milliseconds) { counts.merge(category, milliseconds, Long::sum); }
        Totals result() {
            long educational = count("educational");
            return new Totals(counts.values().stream().mapToLong(Long::longValue).sum(),
                count("productive") + educational, count("social-media") + count("entertainment"),
                educational, Map.copyOf(counts));
        }
        private long count(String category) { return counts.getOrDefault(category, 0L); }
    }
}
