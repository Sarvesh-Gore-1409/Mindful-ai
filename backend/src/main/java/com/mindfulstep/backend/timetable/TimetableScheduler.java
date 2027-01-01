package com.mindfulstep.backend.timetable;

import static com.mindfulstep.backend.timetable.TimetableModels.*;

import com.mindfulstep.backend.career.CareerTimetableBridge.ActiveCareerPlan;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class TimetableScheduler {
    static final Pattern CLOCK = Pattern.compile("(?:[01]\\d|2[0-3]):[0-5]\\d");
    static final String[] DAY_NAMES = {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"};
    static final Set<String> KINDS = Set.of("commitment", "learning", "recreation", "routine");
    static final Set<String> CATEGORIES = Set.of(
        "academic", "coaching", "travel", "study", "golden", "recreation", "game", "personal", "meal", "rest"
    );

    private static final Pattern NUMBER_RE = Pattern.compile("(\\d{1,3})\\s*(?:min|mins|minute|minutes)");

    public static final class ScheduleConflictException extends RuntimeException {
        public ScheduleConflictException(String message) {
            super(message);
        }
    }

    public record DraftOutcome(
        SettingsDto settings,
        List<List<ActivityDto>> week,
        List<WarningDto> warnings,
        boolean sufficientTime,
        int weekdayFreeMinutes,
        int weekendFreeMinutes,
        List<String> candidatePeriods
    ) {}

    private record Interval(
        int start,
        int end,
        String label,
        String kind,
        String category,
        ConceptRef concept,
        ResourceRef resource
    ) {}

    private record Gap(int start, int end) {
        int duration() { return end - start; }
    }

    private TimetableScheduler() {}

    public static DraftOutcome generate(
        SettingsDto baseSettings,
        RoutineAnswersInput routine,
        ActiveCareerPlan career,
        Map<String, String> existingActivityLog,
        String targetDateKey,
        int targetDayIndex,
        String overridePreferred
    ) {
        String wakeStr = nonBlank(routine != null ? routine.wake() : null, baseSettings.wake());
        String sleepStr = nonBlank(routine != null ? routine.sleep() : null, baseSettings.sleep());
        int wake = parseClock(wakeStr);
        int sleepRaw = parseClock(sleepStr);
        if (wake < 0 || sleepRaw < 0 || wake == sleepRaw) {
            throw new ScheduleConflictException("Wake-up and sleeping times must be valid and cannot be the same.");
        }
        int awakeEnd = offset(sleepRaw, wake, sleepRaw);
        if (awakeEnd - wake < 60) {
            throw new ScheduleConflictException("Awake hours are too short to organize a daily routine.");
        }

        int commute = routine != null && routine.commute() != null ? routine.commute() : baseSettings.commute();
        int learningTarget = routine != null && routine.career() != null ? routine.career() : baseSettings.learning();
        int recreationTarget = routine != null && routine.browsing() != null ? routine.browsing() : baseSettings.recreation();
        int studyTarget = routine != null && routine.study() != null ? routine.study() : 0;
        boolean hasExam = routine != null && Boolean.TRUE.equals(routine.exam());
        int gameTarget = routine != null && routine.game() != null ? routine.game() : 0;
        int morningTarget = routine != null && routine.morning() != null ? routine.morning() : 25;
        int lunchTarget = routine != null && routine.lunch() != null ? routine.lunch() : 35;
        String dinnerClock = routine != null && nonBlank(routine.dinner(), null) != null ? routine.dinner() : "19:30";
        String homeClock = routine != null && nonBlank(routine.home(), null) != null ? routine.home() : null;
        int homeCutoff = awakeEnd;
        if (homeClock != null) {
            int homeRaw = parseClock(homeClock);
            if (homeRaw < 0) throw new ScheduleConflictException("Home arrival time must be in HH:mm format.");
            int homeOffset = offset(homeRaw, wake, sleepRaw);
            if (homeOffset <= wake || homeOffset > awakeEnd) {
                throw new ScheduleConflictException("Home arrival time falls outside your waking hours.");
            }
            homeCutoff = homeOffset;
        }

        List<CommitmentInput> commitments = (routine != null && routine.commitments() != null && !routine.commitments().isEmpty())
            ? routine.commitments()
            : baseSettings.commitments();
        List<CoachingSessionInput> coachingSessions = routine != null && routine.sessions() != null
            ? routine.sessions()
            : List.of();

        String preferredPeriod = resolvePreferredPeriod(overridePreferred, routine, baseSettings.preferred());
        String goalText = nonBlank(routine != null ? routine.goal() : null,
            career != null ? career.careerTitle() : baseSettings.goal());
        String learningCourse = career != null ? career.learningCourse() : baseSettings.learningCourse();
        String learningVideo = career != null ? career.learningVideo() : baseSettings.learningVideo();

        ConceptRef activeConcept = career != null
            ? new ConceptRef(career.conceptId(), career.conceptTitle())
            : null;
        ResourceRef primaryResource = null;
        if (career != null && career.resources() != null && !career.resources().isEmpty()) {
            var res = career.resources().get(0);
            primaryResource = new ResourceRef(res.provider(), res.title(), res.url(), res.method());
        }

        PersonalInput personal = routine != null && routine.personal() != null
            ? routine.personal()
            : new PersonalInput(List.of("Offline break"), 20, "evening");
        String personalLabel = personal.labels() != null && !personal.labels().isEmpty()
            ? personal.labels().get(0)
            : "Personal offline time";
        String weekendMode = routine != null && routine.weekend() != null ? routine.weekend() : "same";
        WeekendMinutesInput weekendMinutes = routine != null ? routine.weekendMinutes() : null;

        List<List<ActivityDto>> week = new ArrayList<>(7);
        List<WarningDto> warnings = new ArrayList<>();
        int weekdayFreeSum = 0;
        int weekendFreeSum = 0;
        Map<String, Integer> periodSlack = new HashMap<>(Map.of("morning", 0, "afternoon", 0, "evening", 0));

        for (int day = 0; day < 7; day++) {
            boolean weekend = day >= 5;
            List<Interval> placed = new ArrayList<>();

            // 1. Place fixed commitments & coaching + protect sleep and home arrival
            List<Interval> fixedBlocks = new ArrayList<>();
            for (CommitmentInput c : commitments) {
                if (c.days() != null && c.days().contains(day)) {
                    int s = offset(parseClock(c.start()), wake, sleepRaw);
                    int e = offset(parseClock(c.end()), wake, sleepRaw);
                    if (s < wake || e > awakeEnd || s >= e) {
                        throw new ScheduleConflictException(
                            "Fixed commitment '" + c.label() + "' on " + DAY_NAMES[day] + " conflicts with your sleep schedule."
                        );
                    }
                    if (e + commute > homeCutoff) {
                        throw new ScheduleConflictException(
                            "Commitment and commute for '" + c.label() + "' on " + DAY_NAMES[day] + " extend past home arrival."
                        );
                    }
                    fixedBlocks.add(new Interval(s, e, c.label().strip(), "commitment", "academic", null, null));
                }
            }
            for (CoachingSessionInput session : coachingSessions) {
                if (session.days() != null && session.days().contains(day)) {
                    int s = offset(parseClock(session.start()), wake, sleepRaw);
                    int e = offset(parseClock(session.end()), wake, sleepRaw);
                    if (s < wake || e > awakeEnd || s >= e) {
                        throw new ScheduleConflictException(
                            "Coaching session '" + session.label() + "' on " + DAY_NAMES[day] + " overlaps sleep hours."
                        );
                    }
                    if (e + session.travel() > homeCutoff) {
                        throw new ScheduleConflictException(
                            "Coaching travel for '" + session.label() + "' on " + DAY_NAMES[day] + " passes home arrival."
                        );
                    }
                    fixedBlocks.add(new Interval(s, e, session.label().strip(), "commitment", "coaching", null, null));
                }
            }
            fixedBlocks.sort(Comparator.comparingInt(Interval::start));
            for (int i = 1; i < fixedBlocks.size(); i++) {
                if (fixedBlocks.get(i - 1).end() > fixedBlocks.get(i).start()) {
                    throw new ScheduleConflictException(
                        "Overlapping commitments on " + DAY_NAMES[day] + " between '"
                            + fixedBlocks.get(i - 1).label() + "' and '" + fixedBlocks.get(i).label() + "'."
                    );
                }
            }
            placed.addAll(fixedBlocks);

            // Add commute / travel buffers without colliding with sleep or fixed blocks
            for (CommitmentInput c : commitments) {
                if (commute > 0 && c.days() != null && c.days().contains(day)) {
                    int s = offset(parseClock(c.start()), wake, sleepRaw);
                    int e = offset(parseClock(c.end()), wake, sleepRaw);
                    tryPlaceExact(placed, Math.max(wake, s - commute), s, "Commute to " + c.label().strip(), "routine", "travel");
                    tryPlaceExact(placed, e, Math.min(awakeEnd, e + commute), "Return travel", "routine", "travel");
                }
            }
            for (CoachingSessionInput session : coachingSessions) {
                if (session.travel() > 0 && session.days() != null && session.days().contains(day)) {
                    int s = offset(parseClock(session.start()), wake, sleepRaw);
                    int e = offset(parseClock(session.end()), wake, sleepRaw);
                    tryPlaceExact(placed, Math.max(wake, s - session.travel()), s, "Coaching travel", "routine", "travel");
                    tryPlaceExact(placed, e, Math.min(awakeEnd, e + session.travel()), "Return from coaching", "routine", "travel");
                }
            }

            // 2. Protect morning routine & meals
            if (morningTarget > 0) {
                placeInWindow(placed, wake, Math.min(awakeEnd, wake + morningTarget + 60), wake, Math.min(awakeEnd, wake + 120),
                    Math.min(morningTarget, 45), "Morning routine & breakfast", "routine", "personal", null, null, false);
            }
            if (lunchTarget > 0) {
                int lunchStart = Math.max(wake, 12 * 60);
                int lunchEnd = Math.min(awakeEnd, 15 * 60 + 30);
                if (lunchEnd - lunchStart >= 20) {
                    placeInWindow(placed, wake, awakeEnd, lunchStart, lunchEnd, Math.min(lunchTarget, 60),
                        "Lunch & midday rest", "routine", "meal", null, null, false);
                }
            }
            int dinnerStart = offset(parseClock(dinnerClock), wake, sleepRaw);
            if (dinnerStart >= wake && dinnerStart + 20 <= awakeEnd) {
                placeInWindow(placed, wake, awakeEnd, Math.max(wake, dinnerStart - 30), Math.min(awakeEnd, dinnerStart + 60), 30,
                    "Dinner & screen-free break", "routine", "meal", null, null, false);
            }

            // Track available free minutes & candidate periods across weekdays/weekends
            List<Gap> dayGaps = freeGaps(placed, wake, awakeEnd);
            int dayFree = dayGaps.stream().mapToInt(Gap::duration).sum();
            if (weekend) weekendFreeSum += dayFree;
            else weekdayFreeSum += dayFree;

            for (String period : List.of("morning", "afternoon", "evening")) {
                int[] bounds = periodBounds(period, wake, awakeEnd);
                int slack = gapOverlap(dayGaps, bounds[0], bounds[1]);
                periodSlack.merge(period, slack, Integer::sum);
            }

            // 3. Determine daily budgets (weekday vs weekend)
            int goldenReq = learningTarget;
            if (weekend) {
                goldenReq = switch (weekendMode) {
                    case "more learning" -> Math.min(180, Math.max(learningTarget + 30, 45));
                    case "more rest" -> Math.min(learningTarget, 15);
                    case "custom" -> weekendMinutes != null
                        ? (day == 5 ? weekendMinutes.saturday() : weekendMinutes.sunday())
                        : learningTarget;
                    default -> learningTarget;
                };
            }
            int academicReq = weekend ? (hasExam ? Math.min(studyTarget, 45) : 0) : (hasExam ? Math.min(240, studyTarget + 20) : studyTarget);
            int recreationReq = weekend && "more learning".equals(weekendMode) ? Math.max(15, recreationTarget - 15) : recreationTarget;
            int gameReq = gameTarget;
            int personalReq = personal.minutes();

            // 4. Schedule Golden Study Block first in user's preferred study period
            if (goldenReq > 0) {
                int[] win = periodBounds(preferredPeriod, wake, awakeEnd);
                int scheduled = placeInWindow(
                    placed, wake, awakeEnd, win[0], win[1], goldenReq,
                    "Golden Study Block", "learning", "golden", activeConcept, primaryResource, false
                );
                if (scheduled < goldenReq) {
                    warnings.add(new WarningDto(
                        day, "golden", goldenReq, scheduled,
                        scheduled == 0
                            ? "No open study block fit cleanly without disturbing sleep or commitments."
                            : "Scheduled " + scheduled + " of " + goldenReq + " requested Golden Study minutes."
                    ));
                }
            }

            // 5. Academic study
            if (academicReq > 0) {
                int[] win = periodBounds("evening".equals(preferredPeriod) ? "afternoon" : preferredPeriod, wake, awakeEnd);
                int scheduled = placeInWindow(placed, wake, awakeEnd, win[0], win[1], academicReq,
                    "Academic study", "learning", "study", null, null, true);
                if (scheduled < academicReq) {
                    warnings.add(new WarningDto(day, "study", academicReq, scheduled,
                        "Limited free window for full academic study block."));
                }
            }

            // 6. Personal & offline activities
            if (personalReq > 0) {
                String pPeriod = toSimplePeriod(personal.period());
                int[] win = periodBounds(pPeriod, wake, awakeEnd);
                int scheduled = placeInWindow(placed, wake, awakeEnd, win[0], win[1], personalReq,
                    personalLabel, "routine", "personal", null, null, false);
                if (scheduled < personalReq) {
                    warnings.add(new WarningDto(day, "personal", personalReq, scheduled,
                        "Trimmed personal offline break to keep sleep protected."));
                }
            }

            // 7. Educational games (mind games - arcade safeguard still enforced on server play)
            if (gameReq > 0) {
                int[] win = periodBounds("evening", wake, awakeEnd);
                int scheduled = placeInWindow(placed, wake, awakeEnd, win[0], win[1], gameReq,
                    "Mind Game", "routine", "game", null, null, false);
                if (scheduled < gameReq) {
                    warnings.add(new WarningDto(day, "game", gameReq, scheduled,
                        "Insufficient open time for mind game block."));
                }
            }

            // 8. Recreational screen time
            if (recreationReq > 0) {
                int[] win = periodBounds("evening", wake, awakeEnd);
                int scheduled = placeInWindow(placed, wake, awakeEnd, win[0], win[1], recreationReq,
                    "Recreational screen time", "recreation", "recreation", null, null, false);
                if (scheduled < recreationReq) {
                    warnings.add(new WarningDto(day, "recreation", recreationReq, scheduled,
                        "Recreational screen time capped by remaining awake window."));
                }
            }

            placed.sort(Comparator.comparingInt(Interval::start));
            List<ActivityDto> dayRows = new ArrayList<>(placed.size());
            for (int idx = 0; idx < placed.size(); idx++) {
                Interval block = placed.get(idx);
                String startClock = formatClock(block.start());
                String endClock = formatClock(block.end());
                String slotKey = "d" + day + "-i" + idx;
                String status = "scheduled";
                if (day == targetDayIndex && existingActivityLog != null) {
                    String logKey = targetDateKey + "|" + startClock + "|" + endClock + "|" + block.kind();
                    status = existingActivityLog.getOrDefault(logKey, "scheduled");
                }
                dayRows.add(new ActivityDto(
                    slotKey, slotKey, startClock, endClock, block.label(), block.kind(), block.category(),
                    block.concept(), block.resource(), status
                ));
            }
            week.add(dayRows);
        }

        List<String> candidatePeriods = periodSlack.entrySet().stream()
            .filter(entry -> entry.getValue() >= 105)
            .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
            .map(Map.Entry::getKey)
            .toList();
        if (candidatePeriods.isEmpty()) {
            candidatePeriods = List.of(preferredPeriod);
        }

        SettingsDto effectiveSettings = new SettingsDto(
            wakeStr, sleepStr, learningTarget, recreationTarget, commute, preferredPeriod,
            commitments, goalText,
            nonBlank(baseSettings.timeZone(), "UTC"),
            learningCourse, learningVideo
        );

        boolean sufficient = warnings.stream().noneMatch(w -> "golden".equals(w.category()) || "study".equals(w.category()))
            && weekdayFreeSum / 5 >= Math.min(learningTarget, 15);
        return new DraftOutcome(
            effectiveSettings, week, warnings, sufficient,
            weekdayFreeSum / 5, weekendFreeSum / 2, candidatePeriods
        );
    }

    public static void validateForSave(SettingsDto settings, List<List<ActivityDto>> week) {
        int wake = parseClock(settings.wake());
        int sleep = parseClock(settings.sleep());
        if (wake < 0 || sleep < 0 || wake == sleep) {
            throw new ScheduleConflictException("Wake-up and sleep times must be valid and distinct.");
        }
        if (week == null || week.size() != 7) {
            throw new ScheduleConflictException("A complete 7-day timetable is required.");
        }
        int awakeEnd = offset(sleep, wake, sleep);

        for (CommitmentInput commitment : settings.commitments()) {
            int cs = parseClock(commitment.start());
            int ce = parseClock(commitment.end());
            if (cs < 0 || ce < 0 || cs == ce) {
                throw new ScheduleConflictException("Commitment '" + commitment.label() + "' needs valid start and end times.");
            }
        }

        for (int day = 0; day < 7; day++) {
            List<ActivityDto> rows = week.get(day);
            if (rows.size() > 55) {
                throw new ScheduleConflictException(DAY_NAMES[day] + " exceeds the 55-activity limit.");
            }
            List<Interval> blocks = new ArrayList<>(rows.size());
            for (ActivityDto row : rows) {
                int s = parseClock(row.start());
                int e = parseClock(row.end());
                if (s < 0 || e < 0) {
                    throw new ScheduleConflictException("Invalid clock format on " + DAY_NAMES[day] + ".");
                }
                int startOff = offset(s, wake, sleep);
                int endOff = offset(e, wake, sleep);
                if (startOff < wake || endOff > awakeEnd || startOff >= endOff) {
                    throw new ScheduleConflictException(
                        "Activity '" + row.label() + "' on " + DAY_NAMES[day] + " extends into your protected sleep window."
                    );
                }
                if (!KINDS.contains(row.kind())) {
                    throw new ScheduleConflictException("Unsupported activity kind '" + row.kind() + "'.");
                }
                if (row.category() != null && !row.category().isBlank() && !CATEGORIES.contains(row.category())) {
                    throw new ScheduleConflictException("Unsupported activity category '" + row.category() + "'.");
                }
                blocks.add(new Interval(startOff, endOff, row.label().strip(), row.kind(), row.category(),
                    row.learningConcept(), row.resource()));
            }
            blocks.sort(Comparator.comparingInt(Interval::start));
            int prevEnd = wake;
            for (Interval block : blocks) {
                if (prevEnd > block.start()) {
                    throw new ScheduleConflictException(
                        "Activity '" + block.label() + "' on " + DAY_NAMES[day] + " overlaps an earlier block."
                    );
                }
                prevEnd = block.end();
            }
            for (CommitmentInput commitment : settings.commitments()) {
                if (!commitment.days().contains(day)) continue;
                int reqStart = offset(parseClock(commitment.start()), wake, sleep);
                int reqEnd = offset(parseClock(commitment.end()), wake, sleep);
                boolean preserved = blocks.stream().anyMatch(b ->
                    b.start() == reqStart && b.end() == reqEnd
                        && b.label().equals(commitment.label().strip()) && "commitment".equals(b.kind())
                );
                if (!preserved) {
                    throw new ScheduleConflictException(
                        "Required fixed commitment '" + commitment.label() + "' on " + DAY_NAMES[day] + " cannot be removed or moved."
                    );
                }
            }
        }
    }

    public static RoutineAnswersInput applyInstruction(String instruction, SettingsDto base, RoutineAnswersInput routine) {
        if (instruction == null || instruction.isBlank()) return routine;
        String lower = instruction.toLowerCase(Locale.ROOT);

        String period = routine != null ? routine.period() : base.preferred();
        if (lower.contains("early morning")) period = "early morning";
        else if (lower.contains("morning")) period = "early morning";
        else if (lower.contains("afternoon")) period = "afternoon";
        else if (lower.contains("evening")) period = "evening";
        else if (lower.contains("night")) period = "evening";

        Integer career = routine != null && routine.career() != null ? routine.career() : base.learning();
        Integer browsing = routine != null && routine.browsing() != null ? routine.browsing() : base.recreation();
        Integer study = routine != null ? routine.study() : null;
        Integer game = routine != null ? routine.game() : null;
        String weekend = routine != null ? routine.weekend() : "same";

        if (lower.contains("more rest") || lower.contains("rest on weekend")) weekend = "more rest";
        else if (lower.contains("more learning") || lower.contains("study on weekend")) weekend = "more learning";

        for (String clause : lower.split("\\s*(?:,|;|\\band\\b)\\s*")) {
            Matcher matcher = NUMBER_RE.matcher(clause);
            while (matcher.find()) {
                int mins = Integer.parseInt(matcher.group(1));
                if (clause.contains("scroll") || clause.contains("recreat") || clause.contains("screen") || clause.contains("brows")) {
                    browsing = Math.max(0, Math.min(240, mins));
                } else if (clause.contains("game") || clause.contains("arcade")) {
                    game = Math.max(0, Math.min(30, mins));
                } else if (clause.contains("golden") || clause.contains("career") || clause.contains("learn")) {
                    career = Math.max(15, Math.min(240, mins));
                } else if (clause.contains("study")) {
                    study = Math.max(0, Math.min(240, mins));
                }
            }
        }
        if ((lower.contains("lighter") || lower.contains("shorter")) && !NUMBER_RE.matcher(lower).find()) {
            career = Math.max(15, career - 15);
        }

        return new RoutineAnswersInput(
            routine != null ? routine.goal() : base.goal(),
            routine != null ? routine.interests() : null,
            routine != null ? routine.level() : null,
            routine != null ? routine.status() : null,
            routine != null ? routine.wake() : null,
            routine != null ? routine.morning() : null,
            routine != null ? routine.commitments() : null,
            routine != null ? routine.commute() : null,
            routine != null ? routine.home() : null,
            routine != null ? routine.lunch() : null,
            routine != null ? routine.coaching() : null,
            routine != null ? routine.sessions() : null,
            study,
            routine != null ? routine.exam() : null,
            career,
            period,
            browsing,
            game,
            routine != null ? routine.personal() : null,
            routine != null ? routine.dinner() : null,
            routine != null ? routine.sleep() : null,
            weekend,
            routine != null ? routine.weekendMinutes() : null
        );
    }

    static String toSimplePeriod(String raw) {
        if (raw == null || raw.isBlank()) return "afternoon";
        return switch (raw.strip().toLowerCase(Locale.ROOT)) {
            case "early morning", "morning" -> "morning";
            case "evening", "night" -> "evening";
            default -> "afternoon";
        };
    }

    private static String resolvePreferredPeriod(String overridePreferred, RoutineAnswersInput routine, String fallback) {
        if (overridePreferred != null && Set.of("morning", "afternoon", "evening").contains(overridePreferred)) {
            return overridePreferred;
        }
        if (routine != null && routine.period() != null && !"find a time".equals(routine.period())) {
            return toSimplePeriod(routine.period());
        }
        return Set.of("morning", "afternoon", "evening").contains(fallback) ? fallback : "afternoon";
    }

    private static void tryPlaceExact(List<Interval> placed, int start, int end, String label, String kind, String category) {
        if (end <= start) return;
        for (Interval existing : placed) {
            if (existing.start() < end && start < existing.end()) return;
        }
        placed.add(new Interval(start, end, label, kind, category, null, null));
    }

    private static int placeInWindow(
        List<Interval> placed,
        int wake,
        int awakeEnd,
        int winStart,
        int winEnd,
        int requested,
        String label,
        String kind,
        String category,
        ConceptRef concept,
        ResourceRef resource,
        boolean allowSplit
    ) {
        if (requested <= 0) return 0;
        List<Gap> allGaps = freeGaps(placed, wake, awakeEnd);
        List<Gap> candidateGaps = new ArrayList<>();
        for (Gap gap : allGaps) {
            int clippedStart = Math.max(gap.start(), winStart);
            int clippedEnd = Math.min(gap.end(), winEnd);
            if (clippedEnd - clippedStart >= 10) {
                candidateGaps.add(new Gap(clippedStart, clippedEnd));
            }
        }
        for (Gap gap : allGaps) {
            if (gap.duration() >= 10 && (gap.end() <= winStart || gap.start() >= winEnd || gap.duration() > (winEnd - winStart))) {
                candidateGaps.add(gap);
            }
        }

        if (!allowSplit) {
            Gap best = candidateGaps.stream()
                .filter(g -> g.duration() >= requested)
                .findFirst()
                .orElseGet(() -> candidateGaps.stream().max(Comparator.comparingInt(Gap::duration)).orElse(null));
            if (best == null || best.duration() < 10) return 0;
            int fit = Math.min(requested, best.duration());
            placed.add(new Interval(best.start(), best.start() + fit, label, kind, category, concept, resource));
            return fit;
        }

        int remaining = requested;
        int scheduled = 0;
        for (Gap gap : candidateGaps) {
            if (remaining < 10) break;
            // Re-check against already inserted blocks in this call
            List<Gap> liveGaps = freeGaps(placed, gap.start(), gap.end());
            for (Gap free : liveGaps) {
                if (remaining < 10) break;
                if (free.duration() < 10) continue;
                int fit = Math.min(remaining, free.duration());
                placed.add(new Interval(free.start(), free.start() + fit, label, kind, category, concept, resource));
                remaining -= fit;
                scheduled += fit;
            }
        }
        return scheduled;
    }

    private static List<Gap> freeGaps(List<Interval> placed, int startBound, int endBound) {
        List<Interval> sorted = placed.stream()
            .filter(i -> i.end() > startBound && i.start() < endBound)
            .sorted(Comparator.comparingInt(Interval::start))
            .toList();
        List<Gap> gaps = new ArrayList<>();
        int cursor = startBound;
        for (Interval interval : sorted) {
            int clampedStart = Math.max(startBound, interval.start());
            int clampedEnd = Math.min(endBound, interval.end());
            if (clampedStart > cursor) {
                gaps.add(new Gap(cursor, clampedStart));
            }
            cursor = Math.max(cursor, clampedEnd);
        }
        if (cursor < endBound) {
            gaps.add(new Gap(cursor, endBound));
        }
        return gaps;
    }

    private static int gapOverlap(List<Gap> gaps, int start, int end) {
        int total = 0;
        for (Gap gap : gaps) {
            int s = Math.max(gap.start(), start);
            int e = Math.min(gap.end(), end);
            if (e > s) total += (e - s);
        }
        return total;
    }

    private static int[] periodBounds(String period, int wake, int awakeEnd) {
        int noon = Math.max(wake, Math.min(awakeEnd, 12 * 60));
        int fivePm = Math.max(wake, Math.min(awakeEnd, 17 * 60));
        return switch (period) {
            case "morning" -> new int[]{wake, Math.max(wake + 30, noon)};
            case "afternoon" -> new int[]{noon, Math.max(noon + 30, fivePm)};
            default -> new int[]{fivePm, awakeEnd};
        };
    }

    static int parseClock(String value) {
        if (value == null || !CLOCK.matcher(value).matches()) return -1;
        return Integer.parseInt(value.substring(0, 2)) * 60 + Integer.parseInt(value.substring(3));
    }

    private static int offset(int time, int wake, int sleep) {
        return time >= 0 && wake > sleep && time < wake ? time + 1440 : time;
    }

    private static String formatClock(int absMinutes) {
        int normalized = ((absMinutes % 1440) + 1440) % 1440;
        return String.format("%02d:%02d", normalized / 60, normalized % 60);
    }

    private static String nonBlank(String value, String fallback) {
        return value != null && !value.isBlank() ? value.strip() : fallback;
    }
}
