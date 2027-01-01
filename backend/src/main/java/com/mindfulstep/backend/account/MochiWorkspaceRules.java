package com.mindfulstep.backend.account;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

final class MochiWorkspaceRules {
    private static final Set<String> AVATARS = Set.of("sprout", "star", "sun");
    private static final Set<String> INTENTS = Set.of(
        "checkin", "situation", "subject", "interests", "goal", "career", "roadmap", "timetable",
        "browsing", "scrolling", "games", "tutor", "progress", "break", "focus", "general"
    );
    private static final Set<String> WORKSPACE_FIELDS = Set.of("threads", "avatar", "saved", "revision");
    private static final Set<String> THREAD_FIELDS = Set.of("id", "title", "messages");
    private static final Set<String> MESSAGE_FIELDS = Set.of("id", "role", "text", "at", "intent", "topic", "heart", "actions", "pose");
    private static final Set<String> ACTIONS = Set.of("explore-careers", "draft-timetable", "review-roadmap",
        "plan-focus", "take-break", "explain-concept");
    private static final Set<String> POSES = Set.of("explaining", "encouraging", "happy", "resting");
    private static final Pattern ID = Pattern.compile("[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}");

    private MochiWorkspaceRules() {}

    static boolean accepts(JsonNode value) {
        JsonNode threads = value.path("threads");
        JsonNode revision = value.path("revision");
        if (!number(revision, 1_000_000_000) || revision.asInt() < 1) return false;
        if (!onlyFields(value, WORKSPACE_FIELDS) || !AVATARS.contains(value.path("avatar").asString("")) || !threads.isArray() || threads.size() > 5
            || (value.has("saved") && !textList(value.path("saved"), 20, 100))) return false;

        Set<String> threadIds = new HashSet<>();
        for (JsonNode thread : threads) {
            if (!onlyFields(thread, THREAD_FIELDS) || !validId(thread.path("id"), threadIds) || !text(thread.path("title"), 70)
                || !messages(thread.path("messages"))) return false;
        }
        return true;
    }

    private static boolean messages(JsonNode messages) {
        if (!messages.isArray() || messages.size() > 20) return false;
        Set<String> ids = new HashSet<>();
        for (JsonNode message : messages) {
            String role = message.path("role").asString("");
            if (!onlyFields(message, MESSAGE_FIELDS) || !validId(message.path("id"), ids) || !text(message.path("text"), 400) || !instant(message.path("at"))
                || !Set.of("user", "mochi").contains(role)) return false;
            if (role.equals("user") && (message.has("intent") || message.has("topic") || message.has("heart")
                    || message.has("actions") || message.has("pose"))) return false;
            if (message.has("intent") && !INTENTS.contains(message.path("intent").asString(""))) return false;
            if (message.has("topic") && !text(message.path("topic"), 100)) return false;
            if (message.has("heart") && !message.path("heart").isBoolean()) return false;
            if (message.has("pose") && !POSES.contains(message.path("pose").asString(""))) return false;
            if (message.has("actions")) {
                JsonNode actions = message.path("actions");
                if (!actions.isArray() || actions.size() > 4) return false;
                for (JsonNode action : actions) if (!action.isString() || !ACTIONS.contains(action.asString())) return false;
            }
        }
        return true;
    }

    static boolean gameRound(JsonNode round) {
        return instant(round.path("at")) && AdaptiveWorkspaceRules.date(round.path("day").asString(""))
            && number(round.path("score"), 100) && number(round.path("answered"), 100_000)
            && number(round.path("correct"), round.path("answered").asInt())
            && number(round.path("xp"), 20) && Set.of(0, 20).contains(round.path("xp").asInt())
            && textList(round.path("concepts"), 20, 80)
            && (!round.has("missed") || textList(round.path("missed"), 20, 80));
    }

    private static boolean onlyFields(JsonNode value, Set<String> keys) {
        return value.isObject() && value.properties().stream().allMatch(entry -> keys.contains(entry.getKey()));
    }

    private static boolean number(JsonNode value, int maximum) {
        return value.isIntegralNumber() && value.canConvertToInt() && value.asInt() >= 0 && value.asInt() <= maximum;
    }

    private static boolean textList(JsonNode items, int count, int length) {
        if (!items.isArray() || items.size() > count) return false;
        for (JsonNode item : items) if (!text(item, length)) return false;
        return true;
    }

    private static boolean validId(JsonNode id, Set<String> seen) {
        return id.isString() && ID.matcher(id.asString()).matches() && seen.add(id.asString());
    }

    private static boolean text(JsonNode value, int maximum) {
        return value.isString() && !value.asString().isBlank() && value.asString().length() <= maximum;
    }

    private static boolean instant(JsonNode value) {
        if (!value.isString() || value.asString().length() > 32) return false;
        try {
            Instant.parse(value.asString());
            return true;
        } catch (DateTimeParseException ex) {
            return false;
        }
    }
}
