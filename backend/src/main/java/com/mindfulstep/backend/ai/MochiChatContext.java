package com.mindfulstep.backend.ai;

import com.mindfulstep.backend.account.AccountStore;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

final class MochiChatContext {
    private static final Pattern BROWSING_EXPORT = Pattern.compile(
        "(?:browser|browsing|chrome|firefox)[ _-]?history[\"']?\\s*[:=]|\\b(?:visit_time|last_visit_time|visitCount|transitionType)\\b",
        Pattern.CASE_INSENSITIVE);
    private static final Pattern PRIVATE_KEY = Pattern.compile(
        "-----BEGIN [^-]*PRIVATE KEY-----[\\s\\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)", Pattern.CASE_INSENSITIVE);
    private static final Pattern CREDENTIAL = Pattern.compile(
        "\\b(?:AIza[\\w-]{30,}|AQ\\.[\\w-]{30,}|sk-[\\w-]{12,}|gh[pousr]_[\\w-]{12,}|eyJ[\\w-]{8,}\\.[\\w-]{8,}\\.[\\w-]{8,})(?![\\w-])"
        + "|\\bbearer\\s+[\\w.+=/-]+"
        + "|(?:\\b|_)(?:password|passphrase|secret|api[ _-]?key|(?:access|refresh|session)[ _-]?token|authorization)"
        + "[\"']?\\s*(?::|=|\\bis\\b)\\s*[^\\r\\n]+",
        Pattern.CASE_INSENSITIVE);
    private static final Pattern WEB_DETAIL = Pattern.compile(
        "https?://[^\\s<>]+|www\\.[^\\s<>]+|[\\w.+-]+@[\\w.-]+\\.[a-z]{2,}", Pattern.CASE_INSENSITIVE);

    private MochiChatContext() {}

    static MochiChatRequest from(AccountStore.Account account, UUID conversationId, String message) {
        JsonNode workspace = account.workspace();
        List<MochiChatRequest.Turn> history = new ArrayList<>();
        if (conversationId != null) {
            JsonNode thread = null;
            for (JsonNode candidate : workspace.path("mochi").path("threads")) {
                if (conversationId.toString().equalsIgnoreCase(candidate.path("id").asString(""))) {
                    thread = candidate;
                    break;
                }
            }
            if (thread == null) return null;
            JsonNode messages = thread.path("messages");
            for (int i = Math.max(messages.size() - 8, 0); i < messages.size(); i++) {
                JsonNode line = messages.path(i);
                String role = line.path("role").asString("");
                String text = safe(line.path("text").asString(""), 400);
                if (("user".equals(role) || "mochi".equals(role)) && !text.isEmpty()) {
                    history.add(new MochiChatRequest.Turn(role, text));
                }
            }
        }
        JsonNode profile = workspace.path("profile");
        List<String> interests = new ArrayList<>();
        for (JsonNode item : profile.path("interests")) {
            if (interests.size() == 5) break;
            String value = safe(item.asString(""), 80);
            if (!value.isEmpty()) interests.add(value);
        }
        int completed = 0;
        for (JsonNode milestone : profile.path("genZJourney").path("concepts")) {
            if ("completed".equals(milestone.path("stage").asString(""))) completed++;
        }
        String rawGoal = profile.path("target").asString("");
        if (rawGoal.isBlank()) rawGoal = workspace.path("routine").path("answers").path("goal").asString("");
        if (rawGoal.isBlank()) rawGoal = profile.path("path").asString("");
        String firstName = account.name().strip().split("\\s+", 2)[0];
        var context = new MochiChatRequest.Profile(safe(firstName, 80), account.experience(),
            List.copyOf(interests), safe(rawGoal, 80), Math.min(1000, completed), null, null);
        return new MochiChatRequest(safe(message, 400), List.copyOf(history), context);
    }

    static MochiChatRequest withAnalytics(MochiChatRequest request,
            MochiChatRequest.BrowserActivitySummary browserActivity, MochiChatRequest.ProgressSummary progress) {
        var profile = request.profile();
        return new MochiChatRequest(request.message(), request.history(), new MochiChatRequest.Profile(
            profile.preferredName(), profile.experience(), profile.interests(), profile.careerGoal(),
            profile.completedMilestones(), browserActivity, progress));
    }

    static String safe(String value, int length) {
        if (BROWSING_EXPORT.matcher(value).find()) return "[browsing history removed]";
        String withoutKey = PRIVATE_KEY.matcher(value).replaceAll("[credential removed]");
        String withoutCredentials = CREDENTIAL.matcher(withoutKey).replaceAll("[credential removed]");
        String text = WEB_DETAIL.matcher(withoutCredentials).replaceAll("[private detail removed]").strip();
        if (text.length() <= length) return text;
        int end = Character.isHighSurrogate(text.charAt(length - 1)) ? length - 1 : length;
        return text.substring(0, end);
    }
}
