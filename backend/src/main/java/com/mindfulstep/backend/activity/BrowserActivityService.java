package com.mindfulstep.backend.activity;

import static com.mindfulstep.backend.activity.BrowserActivityDto.*;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
public class BrowserActivityService {
    private static final Pattern DOMAIN = Pattern.compile("(?=.{1,120}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})");
    private static final Duration MAX_EVENT = Duration.ofSeconds(45);
    private static final Duration FUTURE_SKEW = Duration.ofMinutes(5);
    private static final Duration RETENTION = Duration.ofDays(7);
    private final BrowserActivityJdbcRepository repository;
    private final ActivityAggregationService aggregation;

    BrowserActivityService(BrowserActivityJdbcRepository repository, ActivityAggregationService aggregation) {
        this.repository = repository;
        this.aggregation = aggregation;
    }

    public Optional<Totals> sharedWeeklySummary(String email, ZoneId zone) {
        Long owner = repository.account(email, false).orElse(null);
        if (owner == null) return Optional.empty();
        var consent = repository.consent(owner).orElse(null);
        if (consent == null || !consent.granted() || consent.paused() || consent.since() == null) return Optional.empty();
        LocalDate end = LocalDate.now(zone).plusDays(1);
        LocalDate start = end.minusDays(7);
        Range range = new Range(start, end, zone, Period.weekly);
        return Optional.of(aggregation.summarize(range, repository.read(owner, range.from(), range.until()),
            repository.categories(owner)).totals());
    }

    @Transactional
    Receipt synchronize(long owner, List<RawEvent> input) {
        if (input == null || input.isEmpty() || input.size() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send between 1 and 100 activity events.");
        }
        var consent = repository.consent(owner).orElseThrow(() -> forbidden());
        if (!consent.granted() || consent.paused() || consent.since() == null) throw forbidden();
        Instant now = Instant.now();
        List<Event> accepted = new ArrayList<>();
        List<UUID> duplicate = new ArrayList<>();
        List<UUID> discarded = new ArrayList<>();
        Set<UUID> inBatch = new HashSet<>();
        Set<String> exclusions = exclusions(consent.exclusions());
        for (RawEvent raw : input) {
            UUID id = uuid(raw == null ? null : raw.eventId());
            if (id == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each event requires a UUID eventId.");
            if (!inBatch.add(id) || repository.exists(owner, id)) {
                duplicate.add(id);
                continue;
            }
            Event event = parse(raw, id);
            if (event == null || event.start().isBefore(consent.since())
                    || (consent.deletedThrough() != null && !event.start().isAfter(consent.deletedThrough()))
                    || now.plus(FUTURE_SKEW).isBefore(event.end())
                    || event.end().isBefore(now.minus(RETENTION))
                    || excluded(event.domain(), exclusions)) {
                discarded.add(id);
                continue;
            }
            accepted.add(event);
        }
        if (!accepted.isEmpty()) repository.save(owner, accepted);
        return new Receipt(List.copyOf(accepted.stream().map(Event::id).toList()), List.copyOf(duplicate), List.copyOf(discarded));
    }

    @Transactional
    BrowserActivityJdbcRepository.Consent preferences(long owner, boolean granted, boolean paused,
            List<String> rawExclusions, Boolean shareWithAi, long revision) {
        if (rawExclusions == null || rawExclusions.size() > 50) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter up to 50 website domains.");
        }
        List<String> domains = rawExclusions.stream().map(BrowserActivityService::domain).toList();
        if (domains.stream().anyMatch(value -> value == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter website domains without paths or protocols.");
        }
        var prior = repository.consent(owner).orElseThrow(() -> forbidden());
        if (prior.revision() != revision) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Privacy preferences changed. Refresh and try again.");
        }
        repository.preferences(owner, granted, !granted || paused, domains.stream().distinct().toList(),
            shareWithAi == null ? prior.shareWithAi() : shareWithAi);
        return repository.consent(owner, false).orElseThrow(() -> forbidden());
    }

    ActivityAggregationService.Report report(long owner, LocalDate start, LocalDate end, ZoneId zone, Period period) {
        validateRange(start, end, period);
        Range range = new Range(start, end, zone, period);
        return aggregation.summarize(range, repository.read(owner, range.from(), range.until()), repository.categories(owner));
    }

    ActivityAggregationService.Report today(long owner, LocalDate date, ZoneId zone) {
        return report(owner, date, date.plusDays(1), zone, Period.daily);
    }

    ActivityAggregationService.Report week(long owner, LocalDate first, ZoneId zone) {
        return report(owner, first, first.plusWeeks(1), zone, Period.weekly);
    }

    ActivityAggregationService.Report month(long owner, YearMonth month, ZoneId zone) {
        LocalDate start = month.atDay(1);
        return report(owner, start, start.plusMonths(1), zone, Period.monthly);
    }

    @Transactional
    int delete(long owner) {
        repository.consent(owner).orElseThrow(() -> forbidden());
        return repository.deleteHistory(owner, Instant.now());
    }

    @Transactional
    void categories(long owner, List<CategoryChange> changes) {
        repository.categories(owner, normalizeCategories(changes));
    }

    @Transactional
    void replaceCategories(long owner, List<CategoryChange> changes) {
        repository.replaceCategories(owner, normalizeCategories(changes));
    }

    private static List<CategoryChange> normalizeCategories(List<CategoryChange> changes) {
        if (changes == null || changes.size() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Update up to 100 website categories at a time.");
        for (var change : changes) {
            if (change == null || domain(change.domain()) == null
                    || (change.category() != null && !CATEGORIES.contains(change.category()))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose valid domains and supported categories.");
            }
        }
        return changes.stream().map(change -> new CategoryChange(domain(change.domain()), change.category())).toList();
    }

    private static Event parse(RawEvent raw, UUID id) {
        try {
            if (raw == null || domain(raw.domain()) == null || raw.category() == null || !CATEGORIES.contains(raw.category())) return null;
            Instant start = Instant.parse(raw.startedAt());
            Instant end = Instant.parse(raw.endedAt());
            long duration = Duration.between(start, end).toMillis();
            if (duration <= 0 || duration > MAX_EVENT.toMillis() || raw.activeMilliseconds() == null
                    || raw.activeMilliseconds() != duration) return null;
            return new Event(id, domain(raw.domain()), raw.category(), start, end, (int) duration);
        } catch (RuntimeException invalid) {
            return null;
        }
    }

    static String domain(String input) {
        if (input == null) return null;
        String value = input.strip().toLowerCase(Locale.ROOT);
        return DOMAIN.matcher(value).matches() && !value.endsWith(".localhost") && !value.endsWith(".local")
            && !value.endsWith(".internal") && !value.endsWith(".home.arpa") ? value : null;
    }

    private static UUID uuid(String value) {
        try { return value == null ? null : UUID.fromString(value); }
        catch (IllegalArgumentException invalid) { return null; }
    }

    static Set<String> exclusions(String raw) {
        if (raw == null || raw.isBlank()) return Set.of();
        var values = new HashSet<String>();
        for (String line : raw.split("[\\r\\n,]+")) {
            String value = domain(line);
            if (value != null) values.add(value);
        }
        return values;
    }

    static boolean excluded(String value, Set<String> exclusions) {
        return exclusions.stream().anyMatch(domain -> value.equals(domain) || value.endsWith("." + domain));
    }

    private static void validateRange(LocalDate start, LocalDate end, Period period) {
        if (start == null || end == null || end.isBefore(start)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid reporting date range.");
        long days = java.time.temporal.ChronoUnit.DAYS.between(start, end);
        boolean valid = period == Period.daily ? days == 1 : period == Period.weekly ? days == 7 : days >= 1 && days <= 31;
        if (!valid) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose the supported reporting period.");
    }

    private static ResponseStatusException forbidden() {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, "Browser activity consent is inactive. Enable monitoring in the extension settings.");
    }

    record RawEvent(String eventId, String domain, String category, String startedAt, String endedAt, Long activeMilliseconds) {}
    record SyncRequest(@NotEmpty @Size(max = 100) List<RawEvent> events) {}
    record PreferencesRequest(@NotNull Boolean consentGranted, @NotNull Boolean trackingPaused,
                              @NotNull @Size(max = 50) List<String> excludedDomains,
                              @NotNull @jakarta.validation.constraints.PositiveOrZero Long revision) {}
    record CategoryRequest(@NotNull @Size(max = 100) List<CategoryChange> categories) {}
}
