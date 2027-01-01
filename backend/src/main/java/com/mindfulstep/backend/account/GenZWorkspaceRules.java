package com.mindfulstep.backend.account;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

/** Verifies the Gen Z workspace data that can be checked without a device or game session. */
final class GenZWorkspaceRules {

    private static final Pattern TIME = Pattern.compile("(?:[01]\\d|2[0-3]):[0-5]\\d");
    private static final Set<String> CATEGORIES = Set.of(
        "academic", "coaching", "travel", "study", "golden", "recreation", "game", "personal", "meal", "rest"
    );
    private static final Set<String> ACTIVITIES = Set.of("commitment", "routine", "learning", "recreation", "break");
    static final Map<String, String> GAMES = Map.ofEntries(
        Map.entry("logic-master", "Logic Master"), Map.entry("memory-match", "Memory Match"),
        Map.entry("code-quest", "Code Quest"), Map.entry("brain-puzzle", "Brain Puzzle"),
        Map.entry("career-quiz", "Career Quiz"), Map.entry("flashcards", "Knowledge Flashcards"),
        Map.entry("decision-master", "Decision Master"), Map.entry("focus-challenge", "Focus Challenge"),
        Map.entry("sudoku", "Sudoku"), Map.entry("word-puzzles", "Word Puzzles"),
        Map.entry("quick-maths", "Quick Maths"), Map.entry("pattern-recognition", "Pattern Recognition"),
        Map.entry("reaction-time", "Reaction Time"), Map.entry("snake-ladders", "Snakes & Ladders"),
        Map.entry("knowledge-flyer", "Knowledge Flyer"), Map.entry("cloud-jump", "Cloud Jump Trivia"),
        Map.entry("skill-runner", "3D Skill Runner"), Map.entry("doomscroll-dragon", "Battle the Doomscroll Dragon")
    );
    private static final Set<String> CHAT_ROLES = Set.of("You", "Mira");
    private static final Set<String> CHAT_ACTIONS = Set.of("timetable", "career", "roadmap", "browsing", "progress", "games", "focus");
    private static final Set<String> ANSWERS = Set.of(
        "interests", "skills", "situation", "career", "sleep", "commitments", "learning", "estimate", "target"
    );
    private static final Set<String> CAREERS = Set.of("", "software", "games", "design", "data", "projects", "marketing", "cyber", "animation");
    private static final Pattern MARK = Pattern.compile("\\d{4}-\\d{2}-\\d{2}\\|(?:[01]\\d|2[0-3]):[0-5]\\d\\|(?:[01]\\d|2[0-3]):[0-5]\\d\\|(commitment|routine|learning|recreation|break)");

    private GenZWorkspaceRules() {}

    static boolean accepts(String section, JsonNode value, JsonNode previous) {
        return switch (section) {
            case "profile" -> profile(value);
            case "timetable" -> timetable(value);
            case "games" -> games(value);
            case "progress" -> progress(value, previous.path("games"));
            case "mochi" -> MochiWorkspaceRules.accepts(value);
            case "routine" -> RoutineWorkspaceRules.accepts(value);
            default -> true;
        };
    }

    private static boolean profile(JsonNode value) {
        if (value.has("path") && !CAREERS.contains(value.path("path").asString(""))) return false;
        JsonNode journey = value.path("genZJourney");
        if (journey.isMissingNode()) return true;
        if (!journey.isObject() || !number(journey.path("step"), 0, 10)
                || !journey.path("paused").isBoolean() || !journey.path("approved").isBoolean()
                || (journey.path("approved").asBoolean() && journey.path("step").asInt() != 10)
                || !settings(journey.path("settings"))
                || (journey.has("started") && !journey.path("started").isBoolean())
                || !chat(journey.path("chat"))) return false;
        JsonNode answers = journey.path("answers");
        if (!answers.isObject()) return false;
        for (var entry : answers.properties()) {
            if (!ANSWERS.contains(entry.getKey()) || !entry.getValue().isString()
                    || entry.getValue().asString().length() > 240) return false;
        }
        return !journey.has("estimated") || number(journey.path("estimated"), 0, 1440);
    }

    private static boolean chat(JsonNode chat) {
        if (chat.isMissingNode()) return true;
        if (!chat.isArray() || chat.size() > 16) return false;
        for (JsonNode line : chat) {
            if (!CHAT_ROLES.contains(line.path("role").asString("")) || !text(line.path("content"), 400)
                    || (line.has("actionId") && !CHAT_ACTIONS.contains(line.path("actionId").asString("")))) return false;
        }
        return true;
    }

    private static boolean timetable(JsonNode value) {
        JsonNode settings = value.path("settings");
        JsonNode week = value.path("week");
        if (!settings(settings) || !week.isArray() || week.size() != 7) return false;
        int wake = minute(settings.path("wake"));
        int sleep = minute(settings.path("sleep"));
        int endOfDay = offset(sleep, wake, sleep);
        for (int day = 0; day < 7; day++) {
            JsonNode rows = week.path(day);
            if (!rows.isArray() || rows.size() > 55) return false;
            var activities = new ArrayList<Block>();
            for (JsonNode row : rows) {
                int start = offset(minute(row.path("start")), wake, sleep);
                int end = offset(minute(row.path("end")), wake, sleep);
                String kind = row.path("kind").asString("");
                if (!text(row.path("label"), 90) || start < wake || end > endOfDay || start >= end
                        || !ACTIVITIES.contains(kind)
                        || (row.has("category") && !CATEGORIES.contains(row.path("category").asString("")))) return false;
                if (row.has("learningConcept")) {
                    JsonNode concept = row.path("learningConcept");
                    if (!"learning".equals(kind) || !concept.path("id").asString("").matches("[a-z0-9-]{1,64}")
                            || !text(concept.path("title"), 90)) return false;
                }
                activities.add(new Block(start, end, row.path("label").asString(), kind));
            }
            activities.sort(Comparator.comparingInt(Block::start));
            int previousEnd = wake;
            for (Block activity : activities) {
                if (previousEnd > activity.start()) return false;
                previousEnd = activity.end();
            }
            for (JsonNode fixed : settings.path("commitments")) {
                if (!onDay(fixed.path("days"), day)) continue;
                var required = new Block(offset(minute(fixed.path("start")), wake, sleep),
                    offset(minute(fixed.path("end")), wake, sleep), fixed.path("label").asString(), "commitment");
                if (!activities.contains(required)) return false;
            }
        }
        JsonNode moves = value.path("reschedules");
        if (!moves.isMissingNode()) {
            if (!moves.isObject() || moves.size() > 90) return false;
            for (var entry : moves.properties()) {
                if (!AdaptiveWorkspaceRules.date(entry.getKey()) || !number(entry.getValue(), 1, 10_000)) return false;
            }
        }
        JsonNode marks = value.path("activityLog");
        if (marks.isMissingNode()) return true;
        if (!marks.isObject() || marks.size() > 300) return false;
        for (var entry : marks.properties()) {
            if (!MARK.matcher(entry.getKey()).matches()
                    || !Set.of("completed", "skipped").contains(entry.getValue().asString(""))) return false;
        }
        return true;
    }

    private static boolean settings(JsonNode value) {
        int wake = minute(value.path("wake"));
        int sleep = minute(value.path("sleep"));
        if (wake < 0 || sleep < 0 || wake == sleep
                || !number(value.path("learning"), 0, 240)
                || !number(value.path("recreation"), 0, 240)
                || !number(value.path("commute"), 0, 180)
                || !Set.of("morning", "afternoon", "evening").contains(value.path("preferred").asString(""))) return false;
        if ((value.has("goal") && !text(value.path("goal"), 80))
                || (value.has("timeZone") && !text(value.path("timeZone"), 80))
                || (value.has("learningCourse") && !value.path("learningCourse").asString("").matches("cs50|python|mlcc|wai|godot|keyframes|mdn|cisa"))
                || (value.has("learningVideo") && !value.path("learningVideo").asString("").matches("[A-Za-z0-9_-]{11}"))) return false;
        JsonNode commitments = value.path("commitments");
        if (!commitments.isArray() || commitments.size() > 14) return false;
        for (JsonNode row : commitments) {
            if (!text(row.path("label"), 90) || minute(row.path("start")) < 0 || minute(row.path("end")) < 0) return false;
            JsonNode days = row.path("days");
            if (!days.isArray() || days.isEmpty() || days.size() > 7) return false;
            for (JsonNode day : days) if (!number(day, 0, 6)) return false;
        }
        return true;
    }

    static boolean games(JsonNode value) {
        for (var entry : value.properties()) {
            JsonNode result = entry.getValue();
            if (!GAMES.containsValue(entry.getKey()) || !number(result.path("played"), 1, 100_000)
                    || !number(result.path("best"), 0, 100)
                    || (result.has("lastRound") && !MochiWorkspaceRules.gameRound(result.path("lastRound")))) return false;
        }
        return true;
    }

    private static boolean progress(JsonNode value, JsonNode games) {
        JsonNode events = value.path("events");
        if (!events.isObject()) return false;
        for (var entry : events.properties()) {
            String kind = entry.getValue().asString("");
            String key = entry.getKey();
            if (key.startsWith("game:") || kind.equals("game")) {
                String title = key.startsWith("game:") ? GAMES.get(key.substring(5)) : null;
                if (!kind.equals("game") || title == null || !number(games.path(title).path("played"), 1, 100_000)) return false;
            }
        }
        return true;
    }

    private static boolean onDay(JsonNode days, int day) {
        for (JsonNode value : days) if (value.asInt() == day) return true;
        return false;
    }

    private static boolean number(JsonNode node, int min, int max) {
        return node.isIntegralNumber() && node.canConvertToInt() && node.asInt() >= min && node.asInt() <= max;
    }

    private static boolean text(JsonNode node, int max) {
        return node.isString() && !node.asString().isBlank() && node.asString().length() <= max;
    }

    private static int minute(JsonNode node) {
        String value = node.asString("");
        if (!TIME.matcher(value).matches()) return -1;
        return Integer.parseInt(value.substring(0, 2)) * 60 + Integer.parseInt(value.substring(3));
    }

    private static int offset(int time, int wake, int sleep) {
        return time >= 0 && wake > sleep && time < wake ? time + 1440 : time;
    }

    private record Block(int start, int end, String label, String kind) {}
}
