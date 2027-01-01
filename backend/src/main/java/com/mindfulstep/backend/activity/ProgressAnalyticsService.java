package com.mindfulstep.backend.activity;

import static com.mindfulstep.backend.activity.BrowserActivityDto.*;
import static com.mindfulstep.backend.activity.ProgressAnalyticsRepository.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
public class ProgressAnalyticsService {
    private static final int MINUTE = 60_000;
    private final ProgressAnalyticsRepository data;
    private final BrowserActivityJdbcRepository activity;
    private final ActivityAggregationService aggregation;
    private final DetoxRepository detox;

    ProgressAnalyticsService(ProgressAnalyticsRepository data, BrowserActivityJdbcRepository activity,
                             ActivityAggregationService aggregation, DetoxRepository detox) {
        this.data = data;
        this.activity = activity;
        this.aggregation = aggregation;
        this.detox = detox;
    }

    @Transactional(readOnly = true)
    View report(String email, Period period, ZoneId zone, Instant now) {
        var account = data.account(email).orElseThrow(() ->
            new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to view progress."));
        return build(account, period, zone, now, false);
    }

    @Transactional(readOnly = true)
    public Optional<Summary> progressForMochi(String email, ZoneId zone) {
        return data.account(email).map(account -> build(account, Period.weekly, zone, Instant.now(), true))
            .filter(view -> view.totals.focusMinutes() > 0 || view.totals.learningMinutes() > 0
                || view.totals.completedTasks() > 0 || view.roadmap.completed() > 0 || view.totals.browserMinutes() != null)
            .map(view -> new Summary(view.totals.focusMinutes(), view.totals.learningMinutes(),
                view.totals.completedTasks(), view.totals.plannedTasks(), view.roadmap.completed(),
                view.roadmap.total(), view.focusScore.value(),
                view.totals.recreationalMinutes() == null ? null : (int) Math.round(view.totals.recreationalMinutes()),
                view.report.recreationReductionPercent()));
    }

    private View build(Account account, Period period, ZoneId zone, Instant now, boolean forMochi) {
        long owner = account.owner();
        var today = now.atZone(zone).toLocalDate();
        var start = switch (period) {
            case daily -> today;
            case weekly -> today.minusDays(6);
            case monthly -> today.withDayOfMonth(1);
        };
        var end = today.plusDays(1);
        // Compare equally long windows of completed dates. Daily reports compare the two last closed days.
        var changeTo = today;
        var changeFrom = period == Period.daily ? today.minusDays(1) : start;
        var priorFrom = changeFrom.minusDays(ChronoUnit.DAYS.between(changeFrom, changeTo));
        var consent = activity.consent(owner, false).orElse(null);
        boolean monitoring = consent != null && consent.granted() && !consent.paused() && consent.since() != null;
        boolean includeBrowser = !forMochi || monitoring;
        var exclusions = consent == null ? Set.<String>of() : BrowserActivityService.exclusions(consent.exclusions());
        var categories = includeBrowser ? activity.categories(owner) : Map.<String, String>of();
        var events = includeBrowser ? measured(owner, priorFrom, end, zone, exclusions) : List.<Event>of();
        var browser = browser(start, end, zone, events, categories);
        var history = browser(priorFrom, end, zone, events, categories);
        var days = new LinkedHashMap<LocalDate, Day>();
        priorFrom.datesUntil(end).forEach(day -> days.put(day, new Day(day)));
        history.buckets().forEach(bucket -> days.get(LocalDate.parse(bucket.key())).browser = bucket.totals());
        data.focus(owner, priorFrom, end).forEach(item -> days.get(item.day()).focus = item);
        if (!forMochi) {
            data.manual(owner, start, end).forEach(item -> days.get(item.day()).manual = item.phoneMinutes());
        }
        ZoneId scheduleZone = timetableZone(account, zone);
        var tasks = data.tasks(owner, priorFrom, end);
        applyTasks(days, tasks, now, scheduleZone, today);
        var gameDays = forMochi ? List.<GameDay>of() : data.games(owner, start, end);
        for (var game : gameDays) {
            var day = days.get(game.day());
            day.rounds += game.rounds();
            day.best = Math.max(day.best, game.best());
        }
        var roadmap = roadmap(account, zone, days);
        var visible = select(days, start, end);
        var totals = totals(visible);
        var plan = includeBrowser ? detox.plan(owner, false).orElse(null) : null;
        var score = score(account, roadmap, visible, plan, zone, monitoring);
        var current = select(days, changeFrom, changeTo);
        var previous = select(days, priorFrom, changeFrom);
        var progress = new Report(data.achievements(owner, start, end, zone),
            suggestions(totals, roadmap, score),
            change(observedFocus(previous), observedFocus(current), false),
            change(observedLearning(previous), observedLearning(current), false),
            change(recreationAverage(previous), recreationAverage(current), true));
        return new View(period, zone.getId(), start, today, totals,
            visible.stream().map(Day::point).toList(), forMochi ? List.of() : browser.websites(),
            score, new Roadmap(roadmap.view().completed(), roadmap.view().total(), totals.roadmapCompletions()),
            forMochi ? new Detox(null, null, null, 0) : improvement(owner, plan, now, exclusions, categories),
            progress, gameStats(gameDays));
    }

    private List<Event> measured(long owner, LocalDate from, LocalDate until, ZoneId zone, Set<String> exclusions) {
        return activity.read(owner, from.atStartOfDay(zone).toInstant(), until.atStartOfDay(zone).toInstant())
            .stream().filter(event -> !BrowserActivityService.excluded(event.domain(), exclusions)).toList();
    }

    private ActivityAggregationService.Report browser(LocalDate from, LocalDate until, ZoneId zone,
                                                       List<Event> events, Map<String, String> categories) {
        // Daily data points are useful for every reporting window.
        return aggregation.summarize(new Range(from, until, zone, Period.monthly), events, categories);
    }

    private static void applyTasks(Map<LocalDate, Day> days, List<Task> tasks, Instant now, ZoneId scheduleZone,
                                   LocalDate today) {
        var scheduleTime = now.atZone(scheduleZone);
        var logs = tasks.stream().filter(task -> task.day() != null && Set.of("completed", "skipped").contains(task.status()))
            .collect(Collectors.groupingBy(Task::day));
        for (var day : days.values()) {
            var recorded = logs.getOrDefault(day.date, List.of());
            day.completed = (int) recorded.stream().filter(task -> "completed".equals(task.status())).count();
            day.skipped = recorded.size() - day.completed;
            day.learning = unionMinutes(recorded.stream()
                .filter(task -> "completed".equals(task.status()) && "learning".equals(task.kind())).toList());
            day.learningRecorded = recorded.stream().anyMatch(task -> "learning".equals(task.kind()));
            day.planned = recorded.size();
            if (day.date.equals(today) && day.date.equals(scheduleTime.toLocalDate())) {
                var outstanding = tasks.stream().filter(slot -> slot.day() == null
                    && slot.weekday() == today.getDayOfWeek().getValue() - 1
                    && slot.end().isAfter(slot.start()) && !slot.end().isAfter(scheduleTime.toLocalTime())
                    && recorded.stream().noneMatch(task -> sameSlot(task, slot))).toList();
                day.planned += outstanding.size();
                day.learningRecorded |= outstanding.stream().anyMatch(task -> "learning".equals(task.kind()));
            }
        }
    }

    private static boolean sameSlot(Task first, Task second) {
        return first.start().equals(second.start()) && first.end().equals(second.end()) && first.kind().equals(second.kind());
    }

    static int unionMinutes(List<Task> intervals) {
        long seconds = 0;
        LocalTime covered = LocalTime.MIN;
        for (var interval : intervals.stream().sorted(Comparator.comparing(Task::start)).toList()) {
            var start = interval.start().isAfter(covered) ? interval.start() : covered;
            if (interval.end().isAfter(start)) {
                seconds += ChronoUnit.SECONDS.between(start, interval.end());
                covered = interval.end();
            }
        }
        return (int) (seconds / 60);
    }

    private static Score score(Account account, Goal roadmap, List<Day> days, DetoxRepository.Plan plan,
                               ZoneId zone, boolean monitoring) {
        int focusGoal = positive(account.workspace().path("profile").path("focus").asInt(0), 180);
        int learningGoal = positive(account.workspace().path("timetable").path("settings").path("learning").asInt(0), 240);
        var focus = days.stream().filter(day -> day.focus != null && day.focus.sessions() > 0).toList();
        var learning = days.stream().filter(day -> day.learningRecorded).toList();
        double learningDaily = learningGoal > 0 ? learningGoal : roadmap.weeklyMinutes() / 7.0;
        int due = days.stream().mapToInt(day -> day.planned).sum();
        int complete = days.stream().mapToInt(day -> day.completed).sum();
        int measured = 0;
        int within = 0;
        if (monitoring && plan != null && !plan.paused() && plan.zone().equals(zone)) {
            for (var day : days) {
                long offset = ChronoUnit.DAYS.between(plan.start(), day.date);
                if (day.browser == null || day.browser.activeMilliseconds() == 0 || offset < 0 || offset >= 21) continue;
                measured++;
                if (day.browser.recreationalMilliseconds() <= (long) plan.targets().get((int) offset / 7) * MINUTE) within++;
            }
        }
        return weighted(List.of(
            new Component("Focus goal", 35, ratio(focus.stream().mapToInt(day -> day.focus.minutes()).sum(),
                (double) focus.size() * focusGoal), "Server-timed minutes against your saved focus goal on recorded days."),
            new Component("Learning goal", 30, ratio(learning.stream().mapToInt(day -> day.learning).sum(),
                learning.size() * learningDaily), "Completed timetable learning against the saved daily goal or weekly roadmap goal."),
            new Component("Timetable adherence", 20, ratio(complete, due),
                "Completed tasks out of logged outcomes and today's scheduled tasks already due."),
            new Component("Recreation target", 15, ratio(within, measured),
                "Measured days within your approved detox target.")
        ));
    }

    static Score weighted(List<Component> components) {
        var available = components.stream().filter(part -> part.percent() != null).toList();
        int weight = available.stream().mapToInt(Component::weight).sum();
        Integer value = available.size() < 2 || weight == 0 ? null
            : (int) Math.round(available.stream().mapToInt(part -> part.weight() * part.percent()).sum() / (double) weight);
        return new Score(value, components);
    }

    private Detox improvement(long owner, DetoxRepository.Plan plan, Instant now,
                              Set<String> exclusions, Map<String, String> categories) {
        if (plan == null) return new Detox(null, null, null, 0);
        ZoneId zone = plan.zone();
        LocalDate today = now.atZone(zone).toLocalDate();
        LocalDate weekTwo = plan.start().plusWeeks(1);
        LocalDate end = plan.start().plusWeeks(3);
        LocalDate closedThrough = today.isBefore(end) ? today : end;
        if (!closedThrough.isAfter(plan.start())) return new Detox(null, null, null, 0);
        var saved = measured(owner, plan.start(), closedThrough, zone, exclusions);
        var baseline = browser(plan.start(), closedThrough.isBefore(weekTwo) ? closedThrough : weekTwo, zone, saved, categories);
        Double original = measuredAverage(baseline);
        if (!closedThrough.isAfter(weekTwo)) return new Detox(rounded(original), null, null, 0);
        var progress = browser(weekTwo, closedThrough, zone, saved, categories);
        var current = measuredAverage(progress);
        int observed = (int) progress.buckets().stream().filter(day -> day.totals().activeMilliseconds() > 0).count();
        return new Detox(rounded(original), rounded(current), change(original, current, true), observed);
    }

    private static Double measuredAverage(ActivityAggregationService.Report report) {
        long days = report.buckets().stream().filter(day -> day.totals().activeMilliseconds() > 0).count();
        return days == 0 ? null : report.totals().recreationalMilliseconds() / (double) days / MINUTE;
    }

    private static Goal roadmap(Account account, ZoneId zone, Map<LocalDate, Day> days) {
        var state = account.guidance();
        String career = state.path("selectedCareerId").asString("");
        var roadmap = state.path("roadmaps").path(career);
        int completed = 0;
        var lessons = roadmap.path("lessons");
        for (var lesson : lessons) {
            if ("completed".equals(lesson.path("status").asString())) completed++;
            var date = lesson.path("completedAt");
            if (date.isNull() || date.isMissingNode()) continue;
            try {
                var day = days.get(Instant.parse(date.asString()).atZone(zone).toLocalDate());
                if (day != null) day.roadmapCompletions++;
            } catch (java.time.DateTimeException invalid) {
                // Old roadmap snapshots may lack a usable completion time.
            }
        }
        return new Goal(new Roadmap(completed, lessons.isArray() ? lessons.size() : 0, 0),
            positive(roadmap.path("weeklyMinutes").asInt(0), 1200));
    }

    private static List<String> suggestions(Metrics totals, Goal goal, Score score) {
        var items = new ArrayList<String>();
        if (totals.focusSessions() == 0) items.add("Start a focus timer to capture your first session for this period.");
        if (totals.learningMinutes() == 0) items.add("Log a completed learning block in your timetable.");
        if (goal.view().completed() < goal.view().total()) items.add("Pick the next small concept on your career roadmap.");
        for (var part : score.components()) {
            if (part.label().equals("Recreation target") && part.percent() != null && part.percent() < 100) {
                items.add("Plan a short offline break for a time you often browse for recreation.");
            }
        }
        if (items.isEmpty()) items.add("Keep the routine that worked and schedule your next study block.");
        return List.copyOf(items);
    }

    private static List<Game> gameStats(List<GameDay> days) {
        return days.stream().collect(Collectors.groupingBy(GameDay::name)).entrySet().stream()
            .map(entry -> new Game(entry.getKey(), entry.getValue().stream().mapToInt(GameDay::rounds).sum(),
                entry.getValue().stream().mapToInt(GameDay::best).max().orElse(0),
                entry.getValue().stream().mapToLong(GameDay::correct).sum(),
                entry.getValue().stream().mapToLong(GameDay::answered).sum()))
            .sorted(Comparator.comparing(Game::name)).toList();
    }

    private static ZoneId timetableZone(Account account, ZoneId fallback) {
        try { return ZoneId.of(account.workspace().path("timetable").path("settings").path("timeZone").asString(fallback.getId())); }
        catch (java.time.DateTimeException invalid) { return fallback; }
    }

    private static int positive(int value, int cap) { return value > 0 && value <= cap ? value : 0; }
    private static Integer ratio(double actual, double target) {
        return target <= 0 ? null : (int) Math.round(100 * Math.min(1, actual / target));
    }
    private static Integer rounded(Double value) { return value == null ? null : (int) Math.round(value); }
    static Integer change(Double before, Double after, boolean reduction) {
        if (before == null || after == null || before <= 0) return null;
        return (int) Math.round((after - before) / before * (reduction ? -100 : 100));
    }
    private static List<Day> select(Map<LocalDate, Day> days, LocalDate start, LocalDate end) {
        return days.values().stream().filter(day -> !day.date.isBefore(start) && day.date.isBefore(end)).toList();
    }
    private static Double observedFocus(List<Day> days) {
        return days.stream().noneMatch(day -> day.focus != null && day.focus.sessions() > 0)
            ? null : days.stream().filter(day -> day.focus != null).mapToDouble(day -> day.focus.minutes()).sum();
    }
    private static Double observedLearning(List<Day> days) {
        return days.stream().noneMatch(day -> day.learningRecorded) ? null
            : days.stream().mapToDouble(day -> day.learning).sum();
    }
    private static Double recreationAverage(List<Day> days) {
        return days.stream().filter(Day::measured).mapToDouble(day -> day.browser.recreationalMilliseconds() / (double) MINUTE)
            .average().stream().boxed().findFirst().orElse(null);
    }

    private static Metrics totals(List<Day> days) {
        var seen = days.stream().filter(Day::measured).toList();
        var manual = days.stream().filter(day -> day.manual != null).mapToInt(day -> day.manual);
        return new Metrics(minutes(seen, Totals::activeMilliseconds), minutes(seen, Totals::productiveMilliseconds),
            minutes(seen, Totals::recreationalMilliseconds), days.stream().mapToInt(day -> day.learning).sum(),
            days.stream().filter(day -> day.focus != null).mapToInt(day -> day.focus.minutes()).sum(),
            days.stream().filter(day -> day.focus != null).mapToInt(day -> day.focus.sessions()).sum(),
            days.stream().filter(day -> day.focus != null).mapToLong(day -> day.focus.reportedMinutes()).sum(),
            days.stream().mapToInt(day -> day.planned).sum(), days.stream().mapToInt(day -> day.completed).sum(),
            days.stream().mapToInt(day -> day.skipped).sum(),
            days.stream().anyMatch(day -> day.manual != null) ? manual.sum() : null,
            days.stream().mapToInt(day -> day.rounds).sum(), days.stream().mapToInt(day -> day.best).max().orElse(0),
            days.stream().mapToInt(day -> day.roadmapCompletions).sum());
    }
    private static Double minutes(List<Day> days, java.util.function.ToLongFunction<Totals> value) {
        return days.isEmpty() ? null
            : Math.round(100 * days.stream().mapToLong(day -> value.applyAsLong(day.browser)).sum() / (double) MINUTE) / 100.0;
    }

    private static final class Day {
        final LocalDate date;
        Totals browser;
        Focus focus;
        Integer manual;
        int learning, planned, completed, skipped, rounds, best, roadmapCompletions;
        boolean learningRecorded;
        Day(LocalDate date) { this.date = date; }
        boolean measured() { return browser != null && browser.activeMilliseconds() > 0; }
        Point point() {
            var m = totals(List.of(this));
            return new Point(date, m.browserMinutes(), m.productiveMinutes(), m.recreationalMinutes(),
                m.learningMinutes(), m.focusMinutes(), m.focusSessions(), m.reportedFocusMinutes(), m.plannedTasks(),
                m.completedTasks(), m.skippedTasks(), m.manualPhoneMinutes(), m.gameRounds(), m.bestGameScore(), m.roadmapCompletions());
        }
    }

    record View(Period period, String timezone, LocalDate from, LocalDate through, Metrics totals, List<Point> days,
                List<Website> topWebsites, Score focusScore, Roadmap roadmap, Detox detox, Report report, List<Game> games) {}
    record Metrics(Double browserMinutes, Double productiveMinutes, Double recreationalMinutes, int learningMinutes,
                   int focusMinutes, int focusSessions, long reportedFocusMinutes, int plannedTasks, int completedTasks,
                   int skippedTasks, Integer manualPhoneMinutes, int gameRounds, int bestGameScore, int roadmapCompletions) {}
    record Point(LocalDate date, Double browserMinutes, Double productiveMinutes, Double recreationalMinutes, int learningMinutes,
                 int focusMinutes, int focusSessions, long reportedFocusMinutes, int plannedTasks, int completedTasks,
                 int skippedTasks, Integer manualPhoneMinutes, int gameRounds, int bestGameScore, int roadmapCompletions) {}
    record Component(String label, int weight, Integer percent, String detail) {}
    record Score(Integer value, List<Component> components) {}
    record Goal(Roadmap view, int weeklyMinutes) {}
    record Roadmap(int completed, int total, int completedInPeriod) {}
    record Detox(Integer baselineMinutes, Integer currentAverageMinutes, Integer improvementPercent, int measuredDays) {}
    record Report(List<String> achievements, List<String> recommendations, Integer focusChangePercent,
                  Integer learningChangePercent, Integer recreationReductionPercent) {}
    record Game(String name, int rounds, int bestScore, long correct, long answered) {}
    public record Summary(int focusMinutes, int learningMinutes, int completedTasks, int plannedTasks, int roadmapCompleted,
                          int roadmapTotal, Integer focusScore, Integer recreationalMinutes, Integer recreationReductionPercent) {}
}
