package com.mindfulstep.backend.account;

import java.util.Set;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

final class RoutineWorkspaceRules {
    private static final Pattern CLOCK = Pattern.compile("(?:[01]\\d|2[0-3]):[0-5]\\d");
    private static final Set<String> FIELDS = Set.of(
        "goal", "interests", "level", "status", "wake", "morning", "commitments", "commute", "home",
        "lunch", "coaching", "sessions", "study", "exam", "career", "period", "browsing", "game",
        "personal", "dinner", "sleep", "weekend", "weekendMinutes"
    );
    private static final Set<String> PERIODS = Set.of("early morning", "afternoon", "evening", "night", "find a time");

    private RoutineWorkspaceRules() {}

    static boolean accepts(JsonNode value) {
        if (!only(value, Set.of("answers", "done", "cursor", "timeZone", "review", "resources"))
                || !only(value.path("answers"), FIELDS) || !text(value.path("timeZone"), 80)
                || !knownCursor(value.path("cursor").asString(""))) return false;
        JsonNode done = value.path("done");
        if (!done.isArray() || done.size() > FIELDS.size()) return false;
        for (JsonNode key : done) if (!key.isString() || !FIELDS.contains(key.asString())) return false;
        for (var entry : value.path("answers").properties()) {
            var answer = entry.getValue();
            if (!switch (entry.getKey()) {
                case "goal" -> text(answer, 80);
                case "interests" -> text(answer, 160);
                case "wake", "sleep" -> time(answer, false);
                case "home", "dinner" -> time(answer, true);
                case "level" -> Set.of("beginner", "some practice", "project experience").contains(answer.asString(""));
                case "status" -> Set.of("school", "college", "exam", "work", "self", "exploring").contains(answer.asString(""));
                case "coaching" -> Set.of("no", "in person", "online", "selected days").contains(answer.asString(""));
                case "weekend" -> Set.of("same", "more learning", "more rest", "custom").contains(answer.asString(""));
                case "period" -> PERIODS.contains(answer.asString(""));
                case "exam" -> answer.isBoolean();
                case "commute" -> number(answer, 180);
                case "game" -> number(answer, 30);
                case "personal" -> personal(answer);
                case "weekendMinutes" -> only(answer, Set.of("saturday", "sunday"))
                    && number(answer.path("saturday"), 240) && number(answer.path("sunday"), 240);
                case "commitments", "sessions" -> commitments(answer, entry.getKey().equals("sessions"));
                default -> number(answer, 240);
            }) return false;
        }
        if (value.has("resources") && !resources(value.path("resources"))) return false;
        if (!value.has("review")) return true;
        var review = value.path("review");
        return only(review, Set.of("day", "choice")) && AdaptiveWorkspaceRules.date(review.path("day").asString(""))
            && text(review.path("choice"), 80);
    }

    private static boolean knownCursor(String cursor) {
        return cursor.equals("intro") || cursor.equals("preview") || FIELDS.contains(cursor);
    }
    private static boolean personal(JsonNode value) {
        if (!only(value, Set.of("labels", "minutes", "period")) || !number(value.path("minutes"), 240)
                || !PERIODS.contains(value.path("period").asString(""))) return false;
        var labels = value.path("labels");
        if (!labels.isArray() || labels.size() > 6) return false;
        for (JsonNode item : labels) if (!text(item, 30) || item.asString().isBlank()) return false;
        return true;
    }
    private static boolean commitments(JsonNode value, boolean travel) {
        if (!value.isArray() || value.size() > 6) return false;
        for (JsonNode row : value) {
            if (!only(row, travel ? Set.of("label", "start", "end", "days", "travel") : Set.of("label", "start", "end", "days"))
                || !text(row.path("label"), 70) || row.path("label").asString().isBlank()
                || !time(row.path("start"), false) || !time(row.path("end"), false)
                || (travel && !number(row.path("travel"), 120))) return false;
            var days = row.path("days");
            if (!days.isArray() || days.size() < 1 || days.size() > 7) return false;
            for (JsonNode day : days) if (!number(day, 6)) return false;
        }
        return true;
    }
    private static boolean resources(JsonNode value) {
        if (!value.isObject() || value.size() > 35) return false;
        for (var entry : value.properties()) {
            var state = entry.getValue();
            if (!entry.getKey().matches("[A-Za-z0-9_-]{1,20}") || !only(state, Set.of("saved", "watched"))
                    || !state.path("saved").isBoolean() || !state.path("watched").isBoolean()) return false;
        }
        return true;
    }
    private static boolean text(JsonNode node, int max) {
        return node.isString() && node.asString().length() <= max;
    }
    private static boolean number(JsonNode node, int max) {
        return node.isIntegralNumber() && node.canConvertToInt() && node.asInt() >= 0 && node.asInt() <= max;
    }
    private static boolean time(JsonNode node, boolean optional) {
        return node.isString() && ((optional && node.asString().isEmpty()) || CLOCK.matcher(node.asString()).matches());
    }
    private static boolean only(JsonNode node, Set<String> fields) {
        return node.isObject() && node.properties().stream().allMatch(entry -> fields.contains(entry.getKey()));
    }
}
