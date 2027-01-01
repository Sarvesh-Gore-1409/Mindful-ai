package com.mindfulstep.backend.account;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Set;
import tools.jackson.databind.JsonNode;

final class AdaptiveWorkspaceRules {
    private static final Set<String> ACTIONS = Set.of("goal", "interests", "roadmap", "schedule");

    private AdaptiveWorkspaceRules() {}

    static boolean accepts(String section, JsonNode value) {
        return switch (section) {
            case "companion" -> chat(value.path("messages"));
            case "dailyUsage" -> usage(value.path("days"));
            default -> true;
        };
    }

    private static boolean chat(JsonNode messages) {
        if (!messages.isArray() || messages.size() > 20) return false;
        for (JsonNode message : messages) {
            String speaker = message.path("speaker").asString("");
            String action = message.path("action").asString("");
            if (!message.isObject() || !Set.of("user", "bot").contains(speaker)
                || !text(message.path("text"), 400)
                || (message.has("action") && (!speaker.equals("bot") || !ACTIONS.contains(action)))
                || (action.equals("roadmap") != message.has("subject"))
                || (message.has("subject") && !text(message.path("subject"), 140))) return false;
        }
        return true;
    }

    private static boolean usage(JsonNode days) {
        if (!days.isObject() || days.size() > 90) return false;
        for (var entry : days.properties()) {
            if (!date(entry.getKey())) return false;
            JsonNode day = entry.getValue();
            if (!day.isObject() || !duration(day.path("phone")) || !duration(day.path("social"))
                || !duration(day.path("learning")) || day.path("social").asInt() > day.path("phone").asInt()) return false;
        }
        return true;
    }

    static boolean date(String value) {
        if (!value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) return false;
        try {
            LocalDate.parse(value);
            return true;
        } catch (DateTimeParseException ex) {
            return false;
        }
    }

    private static boolean duration(JsonNode value) {
        return value.isIntegralNumber() && value.canConvertToInt() && value.asInt() >= 0 && value.asInt() <= 1440;
    }

    private static boolean text(JsonNode value, int max) {
        return value.isString() && !value.asString().isBlank() && value.asString().length() <= max;
    }
}
