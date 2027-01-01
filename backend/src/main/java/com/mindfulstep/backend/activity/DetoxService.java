package com.mindfulstep.backend.activity;

import static com.mindfulstep.backend.activity.BrowserActivityDto.*;

import com.mindfulstep.backend.ai.AiServiceClient;
import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.Semaphore;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
class DetoxService {
    private static final int MINUTE = 60_000;
    private static final Duration COOLDOWN = Duration.ofMinutes(30);
    private final BrowserActivityJdbcRepository activity;
    private final ActivityAggregationService aggregation;
    private final DetoxRepository detox;
    private final AiServiceClient ai;
    private final Semaphore aiSlots = new Semaphore(4);

    DetoxService(BrowserActivityJdbcRepository activity, ActivityAggregationService aggregation,
                 DetoxRepository detox, AiServiceClient ai) {
        this.activity = activity;
        this.aggregation = aggregation;
        this.detox = detox;
        this.ai = ai;
    }

    Status status(String email, String timezone) {
        return status(owner(email, false), zone(timezone), Instant.now());
    }

    @Transactional
    Status approve(String email, String timezone, List<Integer> targets) {
        if (!validTargets(targets)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Approve three gradually decreasing targets.");
        }
        long owner = owner(email, true);
        Instant now = Instant.now();
        ZoneId zone = zone(timezone);
        var consent = activity.consent(owner, true).orElse(null);
        if (!monitoring(consent)) throw conflict("Enable browser monitoring before approving targets.");
        var existing = detox.plan(owner, true).orElse(null);
        if (existing != null && !completed(existing, today(now, existing.zone()))) {
            if (existing.targets().equals(targets) && existing.zone().equals(zone)) {
                return status(owner, zone, now);
            }
            throw conflict("Your approved plan is already active.");
        }
        var snapshot = status(owner, zone, now, null);
        if (snapshot.observedDays() == 0) throw conflict("Wait for the first browser activity sync before approving targets.");
        detox.approve(owner, today(now, zone), zone, targets);
        return status(owner, zone, now);
    }

    @Transactional
    Status pause(String email, boolean paused) {
        long owner = owner(email, true);
        var plan = detox.plan(owner, true).orElseThrow(() -> conflict("Approve a plan first."));
        detox.pause(owner, paused);
        return status(owner, plan.zone(), Instant.now());
    }

    Suggestion suggestion(String email, String timezone, boolean shareWithAi) {
        long owner = owner(email, false);
        var current = status(owner, zone(timezone), Instant.now());
        if (!shareWithAi || !current.monitoring() || current.baselineMinutes() == null
                || !activity.consent(owner, false).map(BrowserActivityJdbcRepository.Consent::shareWithAi).orElse(false)
                || !aiSlots.tryAcquire()) return new Suggestion(current.suggestion(), "rules");
        try {
            int week = current.plan() == null ? 1 : current.plan().week();
            int target = current.today().targetMinutes() == null
                ? current.baselineMinutes() : current.today().targetMinutes();
            return ai.detoxSuggestion(owner, new AiServiceClient.DetoxContext(current.baselineMinutes(),
                    current.observedDays(), week, target, Math.min(10_000, current.learningCompletions()),
                    current.distractionHours()))
                .map(text -> new Suggestion(text, "gemini"))
                .orElseGet(() -> new Suggestion(current.suggestion(), "rules"));
        } finally {
            aiSlots.release();
        }
    }

    @Transactional
    Reminder reminder(long owner, String rawDomain, String reportedCategory, Instant now) {
        String domain = BrowserActivityService.domain(rawDomain);
        if (domain == null || reportedCategory == null || !CATEGORIES.contains(reportedCategory)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Supply a website domain and supported category.");
        }
        var consent = activity.consent(owner, true).orElse(null);
        if (!monitoring(consent)) return new Reminder(null);
        var exclusions = BrowserActivityService.exclusions(consent.exclusions());
        if (BrowserActivityService.excluded(domain, exclusions)) return new Reminder(null);

        var plan = detox.plan(owner, true).orElse(null);
        if (plan == null || plan.paused()) return new Reminder(null);
        var date = today(now, plan.zone());
        if (date.isBefore(plan.start()) || completed(plan, date) || coolingDown(plan.lastReminder(), now)) {
            return new Reminder(null);
        }
        var categories = activity.categories(owner);
        String category = ActivityAggregationService.category(domain, reportedCategory, categories);
        if (!"social-media".equals(category) && !"entertainment".equals(category)) return new Reminder(null);

        String reason = null;
        if (detox.inStudySession(owner, now, plan.zone())) {
            reason = "study";
        } else {
            var range = new Range(date, date.plusDays(1), plan.zone(), Period.daily);
            var report = aggregation.summarize(range, events(owner, range, exclusions), categories);
            if (report.totals().recreationalMilliseconds() > (long) target(plan, date) * MINUTE) reason = "limit";
        }
        if (reason != null) detox.markReminder(owner, now);
        return new Reminder(reason);
    }

    private Status status(long owner, ZoneId zone, Instant now) {
        return status(owner, zone, now, detox.plan(owner, false).orElse(null));
    }

    private Status status(long owner, ZoneId requestedZone, Instant now, DetoxRepository.Plan plan) {
        ZoneId zone = plan == null ? requestedZone : plan.zone();
        LocalDate today = today(now, zone);
        LocalDate next = today.plusDays(1);
        LocalDate from = today.minusDays(6);
        var consent = activity.consent(owner, false).orElse(null);
        boolean isMonitoring = monitoring(consent);
        Set<String> exclusions = isMonitoring ? BrowserActivityService.exclusions(consent.exclusions()) : Set.of();
        Map<String, String> categories = isMonitoring ? activity.categories(owner) : Map.of();
        var baselineRange = new Range(from, next, zone, Period.weekly);
        List<Event> saved = isMonitoring ? events(owner, baselineRange, exclusions) : List.of();
        var recent = aggregation.summarize(baselineRange, saved, categories);
        var observed = recent.buckets().stream().filter(day -> day.totals().activeMilliseconds() > 0).toList();
        Integer baseline = observed.isEmpty() ? null : Math.min(1440, (int) Math.round(
            recent.totals().recreationalMilliseconds() / ((double) observed.size() * MINUTE)));
        var hours = distractionHours(baselineRange, saved, categories);
        int learning = detox.learningCompletions(owner, from, next);

        var day = observed.stream().filter(bucket -> bucket.key().equals(today.toString())).findFirst().orElse(null);
        Long actualMillis = day == null ? null : day.totals().recreationalMilliseconds();
        boolean finished = plan != null && completed(plan, today);
        Integer target = plan == null || finished || today.isBefore(plan.start()) ? null : target(plan, today);
        var usage = new Today(target, actualMillis == null ? null : minutes(actualMillis),
            target == null || actualMillis == null ? null : minutes(Math.max(0L, (long) target * MINUTE - actualMillis)));

        List<Week> weeks = List.of();
        if (plan != null) {
            var end = plan.start().plusWeeks(3).isBefore(next) ? plan.start().plusWeeks(3) : next;
            Map<String, Totals> days = Map.of();
            if (isMonitoring && end.isAfter(plan.start())) {
                var covered = new Range(plan.start(), end, zone, Period.monthly);
                var slices = plan.start().isBefore(from) ? events(owner, covered, exclusions) : saved;
                var report = aggregation.summarize(covered, slices, categories);
                days = report.buckets().stream().collect(Collectors.toMap(Bucket::key, Bucket::totals));
            }
            weeks = List.of(week(plan, 1, today, days), week(plan, 2, today, days), week(plan, 3, today, days));
        }
        var view = plan == null ? null : new PlanView(plan.targets(), plan.start(), weekNumber(plan, today), plan.paused(), finished);
        return new Status(isMonitoring, zone.getId(), baseline, observed.size(), proposal(baseline), view, usage,
            weeks, advice(baseline, view, hours, learning), hours, learning);
    }

    private List<Event> events(long owner, Range range, Set<String> exclusions) {
        return activity.read(owner, range.from(), range.until()).stream()
            .filter(event -> !BrowserActivityService.excluded(event.domain(), exclusions)).toList();
    }

    private List<String> distractionHours(Range recent, List<Event> saved, Map<String, String> categories) {
        Map<String, Long> hours = new HashMap<>();
        var range = new Range(recent.start(), recent.end(), recent.zone(), Period.daily);
        aggregation.summarize(range, saved, categories).buckets().forEach(bucket -> {
            long time = bucket.totals().recreationalMilliseconds();
            if (time > 0) hours.merge(bucket.key().substring(0, 5), time, Long::sum);
        });
        return hours.entrySet().stream()
            .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()).thenComparing(Map.Entry.comparingByKey()))
            .limit(3).map(Map.Entry::getKey).toList();
    }

    private static Week week(DetoxRepository.Plan plan, int week, LocalDate today, Map<String, Totals> usage) {
        int target = plan.targets().get(week - 1);
        int reported = 0;
        int within = 0;
        long actual = 0;
        var start = plan.start().plusWeeks(week - 1);
        var end = start.plusWeeks(1);
        for (var day = start; day.isBefore(end) && day.isBefore(today); day = day.plusDays(1)) {
            var totals = usage.get(day.toString());
            if (totals == null || totals.activeMilliseconds() == 0) continue;
            reported++;
            actual += totals.recreationalMilliseconds();
            if (totals.recreationalMilliseconds() <= (long) target * MINUTE) within++;
        }
        return new Week(week, target, reported, within, minutes(actual));
    }

    static List<Integer> proposal(Integer baseline) {
        if (baseline == null) return List.of();
        return List.of(baseline, (int) Math.ceil(baseline * 0.90), (int) Math.ceil(baseline * 0.80));
    }

    static boolean validTargets(List<Integer> targets) {
        if (targets == null || targets.size() != 3 || targets.stream().anyMatch(Objects::isNull)) return false;
        int first = targets.get(0);
        int next = targets.get(1);
        int last = targets.get(2);
        return first <= 1440 && last >= 0 && first >= next && next >= last && last >= first * 0.75;
    }

    static boolean coolingDown(Instant last, Instant now) {
        return last != null && now.isBefore(last.plus(COOLDOWN));
    }

    private static String advice(Integer baseline, PlanView plan, List<String> hours, int learning) {
        if (baseline == null) return "Sync some browser activity to create a measured baseline.";
        if (plan == null || plan.week() == 1) {
            return hours.isEmpty() ? "Notice when you naturally take breaks and what helps you return to a task."
                : "Notice what you were doing before recreational browsing around " + hours.get(0) + ".";
        }
        if (plan.week() == 2) return "Try moving one recreational visit to a planned break after study.";
        return learning > 0 ? "Reuse the routine that helped you finish a learning session this week."
            : "Attach a short offline break to the end of your next planned study session.";
    }

    private static boolean monitoring(BrowserActivityJdbcRepository.Consent consent) {
        return consent != null && consent.granted() && !consent.paused() && consent.since() != null;
    }

    private long owner(String email, boolean lock) {
        return activity.account(email, lock).orElseThrow(() ->
            new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to continue."));
    }

    static ZoneId zone(String timezone) {
        try { return ZoneId.of(timezone); }
        catch (DateTimeException invalid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid timezone.");
        }
    }

    private static LocalDate today(Instant now, ZoneId zone) { return now.atZone(zone).toLocalDate(); }
    private static boolean completed(DetoxRepository.Plan plan, LocalDate day) { return !day.isBefore(plan.start().plusWeeks(3)); }
    private static int weekNumber(DetoxRepository.Plan plan, LocalDate day) {
        return (int) Math.max(1, Math.min(3, ChronoUnit.WEEKS.between(plan.start(), day) + 1));
    }
    private static int target(DetoxRepository.Plan plan, LocalDate date) { return plan.targets().get(weekNumber(plan, date) - 1); }
    private static int minutes(long milliseconds) { return (int) (milliseconds / MINUTE); }
    private static ResponseStatusException conflict(String message) { return new ResponseStatusException(HttpStatus.CONFLICT, message); }

    record Status(boolean monitoring, String timezone, Integer baselineMinutes, int observedDays,
                  List<Integer> proposedTargets, PlanView plan, Today today, List<Week> weeks,
                  String suggestion, List<String> distractionHours, int learningCompletions) {}
    record PlanView(List<Integer> targets, LocalDate startDate, int week, boolean paused, boolean completed) {}
    record Today(Integer targetMinutes, Integer actualMinutes, Integer remainingMinutes) {}
    record Week(int week, int targetMinutes, int reportedDays, int daysWithinTarget, int actualMinutes) {}
    record Suggestion(String suggestion, String source) {}
    record Reminder(String reason) {}
}
