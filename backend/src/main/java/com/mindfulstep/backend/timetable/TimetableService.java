package com.mindfulstep.backend.timetable;

import static com.mindfulstep.backend.timetable.TimetableModels.*;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.account.AccountStore.Account;
import com.mindfulstep.backend.ai.AiServiceClient;
import com.mindfulstep.backend.ai.TimetableAiRequest;
import com.mindfulstep.backend.career.CareerTimetableBridge;
import com.mindfulstep.backend.career.CareerTimetableBridge.ActiveCareerPlan;
import com.mindfulstep.backend.timetable.TimetableScheduler.DraftOutcome;
import com.mindfulstep.backend.timetable.TimetableScheduler.ScheduleConflictException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

@Service
public class TimetableService {
    private static final Pattern SLOT_TOKEN = Pattern.compile("^d([0-6])-i(\\d{1,3})$");
    private static final Pattern DIGITS = Pattern.compile("^\\d{1,19}$");

    private final ObjectProvider<AccountStore> stores;
    private final ObjectProvider<JdbcTemplate> jdbcs;
    private final ObjectProvider<AiServiceClient> ais;
    private final CareerTimetableBridge careerBridge;
    private final ObjectMapper json;

    public TimetableService(
        ObjectProvider<AccountStore> stores,
        ObjectProvider<JdbcTemplate> jdbcs,
        ObjectProvider<AiServiceClient> ais,
        CareerTimetableBridge careerBridge,
        ObjectMapper json
    ) {
        this.stores = stores;
        this.jdbcs = jdbcs;
        this.ais = ais;
        this.careerBridge = careerBridge;
        this.json = json;
    }

    private record PersistedSlotMeta(String activityId, ConceptRef concept, ResourceRef resource) {}

    public TimetableResponse current(String email) {
        Account account = requireAccount(email);
        JsonNode workspace = account.workspace();
        SettingsDto settings = extractSettings(account, workspace);
        LocalDate today = todayFor(settings.timeZone());
        int dayIdx = today.getDayOfWeek().getValue() - 1;
        Map<String, String> activityLog = extractActivityLog(workspace.path("timetable").path("activityLog"));
        Map<String, Integer> reschedules = extractReschedules(workspace.path("timetable").path("reschedules"));
        Map<String, PersistedSlotMeta> dbMeta = loadSlotMetadata(account.email());
        ActiveCareerPlan career = careerBridge.resolve(account.email(), workspace).orElse(null);

        JsonNode savedWeek = workspace.path("timetable").path("week");
        boolean hasApproved = savedWeek.isArray() && savedWeek.size() == 7;
        List<List<ActivityDto>> week = hasApproved
            ? hydrateWeek(savedWeek, activityLog, today.toString(), dayIdx, dbMeta)
            : emptyWeek();

        GoldenRecommendation golden = buildGoldenRecommendation(career, settings, settings.learning());
        return new TimetableResponse(
            account.experience(),
            hasApproved,
            false,
            false,
            true,
            settings,
            week,
            activityLog,
            reschedules,
            List.of(),
            golden,
            hasApproved
                ? "Your confirmed timetable protects commitments, sleep, and study blocks."
                : "Answer your routine preferences or generate a personalized draft when ready.",
            golden != null ? "Golden block: " + golden.conceptTitle() : "Keep sessions steady and phone-free.",
            "rules"
        );
    }

    public TimetableResponse generateDraft(String email, GenerateRequest req) {
        Account account = requireAccount(email);
        JsonNode workspace = account.workspace();
        SettingsDto baseSettings = req.settings() != null ? req.settings() : extractSettings(account, workspace);
        RoutineAnswersInput routine = req.routineAnswers() != null ? req.routineAnswers() : extractRoutine(workspace);
        ActiveCareerPlan career = careerBridge.resolve(account.email(), workspace).orElse(null);
        boolean keepLog = req.preserveCompleted() == null || req.preserveCompleted();
        Map<String, String> activityLog = keepLog
            ? extractActivityLog(workspace.path("timetable").path("activityLog"))
            : Map.of();
        Map<String, Integer> reschedules = extractReschedules(workspace.path("timetable").path("reschedules"));
        LocalDate today = todayFor(baseSettings.timeZone());
        int dayIdx = today.getDayOfWeek().getValue() - 1;

        return buildDraftResponse(
            account, baseSettings, routine, career, activityLog, reschedules,
            today.toString(), dayIdx, req.preferred(), Boolean.TRUE.equals(req.useGemini())
        );
    }

    public TimetableResponse regenerateDraft(String email, RegenerateRequest req) {
        Account account = requireAccount(email);
        JsonNode workspace = account.workspace();
        SettingsDto baseSettings = req.settings() != null ? req.settings() : extractSettings(account, workspace);
        RoutineAnswersInput routine = req.routineAnswers() != null ? req.routineAnswers() : extractRoutine(workspace);

        if (req.instruction() != null && !req.instruction().isBlank()) {
            routine = TimetableScheduler.applyInstruction(req.instruction(), baseSettings, routine);
        }
        routine = mergeRegenerateOverrides(req, baseSettings, routine);

        ActiveCareerPlan career = careerBridge.resolve(account.email(), workspace).orElse(null);
        boolean keepLog = req.preserveCompleted() == null || req.preserveCompleted();
        Map<String, String> activityLog = keepLog
            ? extractActivityLog(workspace.path("timetable").path("activityLog"))
            : Map.of();
        Map<String, Integer> reschedules = extractReschedules(workspace.path("timetable").path("reschedules"));
        LocalDate today = todayFor(baseSettings.timeZone());
        int dayIdx = today.getDayOfWeek().getValue() - 1;

        return buildDraftResponse(
            account, baseSettings, routine, career, activityLog, reschedules,
            today.toString(), dayIdx, req.preferred(), Boolean.TRUE.equals(req.useGemini())
        );
    }

    @Transactional
    public TimetableResponse approveAndSave(String email, SaveRequest req) {
        if (!req.confirmed()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Confirm before saving or replacing your approved timetable."
            );
        }
        Account account = requireAccount(email);
        TimetableScheduler.validateForSave(req.settings(), req.week());

        JsonNode workspace = account.workspace();
        JsonNode existingTimetable = workspace.path("timetable");
        Map<String, String> logMap = req.activityLog() != null
            ? req.activityLog()
            : extractActivityLog(existingTimetable.path("activityLog"));
        Map<String, Integer> reschedules = new LinkedHashMap<>(
            req.reschedules() != null ? req.reschedules() : extractReschedules(existingTimetable.path("reschedules"))
        );

        boolean hadExisting = existingTimetable.path("week").isArray() && existingTimetable.path("week").size() == 7;
        if (hadExisting && Boolean.TRUE.equals(req.trackReschedule())) {
            String todayKey = todayFor(req.settings().timeZone()).toString();
            reschedules.put(todayKey, Math.min(10_000, reschedules.getOrDefault(todayKey, 0) + 1));
        }

        ObjectNode timetableNode = toTimetableWorkspaceNode(req.settings(), req.week(), logMap, reschedules);
        AccountStore store = requireStore();
        store.save(account.email(), "timetable", timetableNode);

        if (req.routineAnswers() != null) {
            saveRoutineSnapshot(store, account, req.settings(), req.routineAnswers());
        }
        return current(account.email());
    }

    @Transactional
    public TimetableResponse updateActivityStatus(String email, String rawId, StatusUpdateRequest req) {
        Account account = requireAccount(email);
        JsonNode timetable = account.workspace().path("timetable");
        JsonNode weekNode = timetable.path("week");
        if (!weekNode.isArray() || weekNode.size() != 7) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No approved timetable found.");
        }

        SlotLocation loc = resolveSlotLocation(account.email(), rawId, weekNode);
        JsonNode row = weekNode.path(loc.day()).path(loc.index());
        if (row.isMissingNode() || !row.isObject()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Timetable activity was not found.");
        }

        String timeZone = timetable.path("settings").path("timeZone").asString("UTC");
        String targetDate = req.date() != null && !req.date().isBlank() ? req.date() : todayFor(timeZone).toString();
        String logKey = targetDate + "|" + row.path("start").asString("") + "|" + row.path("end").asString("")
            + "|" + row.path("kind").asString("routine");

        ObjectNode mutable = timetable.isObject() ? (ObjectNode) timetable.deepCopy() : json.createObjectNode();
        ObjectNode logObj = mutable.path("activityLog").isObject()
            ? (ObjectNode) mutable.path("activityLog").deepCopy()
            : json.createObjectNode();

        if ("scheduled".equals(req.status())) {
            logObj.remove(logKey);
        } else {
            logObj.put(logKey, req.status());
        }
        mutable.set("activityLog", logObj);

        AccountStore store = requireStore();
        store.save(account.email(), "timetable", mutable);
        updateNormalizedSlotStatus(account.email(), loc.day(), loc.index(), targetDate, req.status(), logKey);
        return current(account.email());
    }

    @Transactional
    public TimetableResponse attachResource(String email, String slotKey, String start, String end, String previousUrl,
            ResourceRef resource, ConceptRef concept, int watchSeconds) {
        JdbcTemplate jdbc = jdbcs.getIfAvailable();
        if (jdbc != null) {
            jdbc.queryForList("SELECT id FROM user_account WHERE email = ? FOR UPDATE", Long.class, email);
        }
        Account account = requireAccount(email);
        JsonNode timetable = account.workspace().path("timetable");
        JsonNode week = timetable.path("week");
        if (!week.isArray() || week.size() != 7) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Approve a timetable before attaching a resource.");
        }
        SlotLocation loc = resolveSlotLocation(email, slotKey, week);
        var mutable = (ObjectNode) timetable.deepCopy();
        JsonNode row = mutable.path("week").path(loc.day()).path(loc.index());
        if (!(row instanceof ObjectNode slot) || !"learning".equals(slot.path("kind").asString(""))
                || !start.equals(slot.path("start").asString("")) || !end.equals(slot.path("end").asString(""))
                || !java.util.Objects.equals(previousUrl, slot.path("resource").path("url").asString(null))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This study block changed. Refresh and review it before attaching.");
        }
        int minutes = (int) java.time.Duration.between(java.time.LocalTime.parse(start), java.time.LocalTime.parse(end)).toMinutes();
        if (minutes < 0) minutes += 1440;
        if (watchSeconds > (minutes - Math.max(5, (minutes * 3 + 9) / 10)) * 60 && watchSeconds > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a study block with enough time for this video and practice.");
        }
        slot.set("resource", json.valueToTree(resource));
        if (!slot.has("learningConcept") && concept != null) slot.set("learningConcept", json.valueToTree(concept));
        requireStore().save(email, "timetable", mutable);
        return current(email);
    }

    private TimetableResponse buildDraftResponse(
        Account account,
        SettingsDto baseSettings,
        RoutineAnswersInput routine,
        ActiveCareerPlan career,
        Map<String, String> activityLog,
        Map<String, Integer> reschedules,
        String targetDateKey,
        int targetDayIndex,
        String overridePreferred,
        boolean useGemini
    ) {
        DraftOutcome firstPass = TimetableScheduler.generate(
            baseSettings, routine, career, activityLog, targetDateKey, targetDayIndex, overridePreferred
        );

        String aiSource = "rules";
        String explanation = buildRuleExplanation(firstPass, career);
        String focusNote = career != null
            ? "Focus milestone: " + career.milestone()
            : "Protect uninterrupted study minutes before checking recreational apps.";

        DraftOutcome chosen = firstPass;
        AiServiceClient aiClient = useGemini && account.shareWithAi() ? ais.getIfAvailable() : null;
        if (useGemini && aiClient != null) {
            TimetableAiRequest aiReq = new TimetableAiRequest(
                account.experience(),
                firstPass.settings().goal(),
                career != null ? career.careerTitle() : null,
                career != null ? career.conceptTitle() : null,
                firstPass.settings().learning(),
                firstPass.settings().recreation(),
                firstPass.weekdayFreeMinutes(),
                firstPass.weekendFreeMinutes(),
                firstPass.settings().preferred(),
                firstPass.candidatePeriods(),
                routine != null && Boolean.TRUE.equals(routine.exam())
            );
            Optional<TimetableAiRequest.Result> suggestion = aiClient.timetableSuggestion(account.email(), aiReq);
            if (suggestion.isPresent()) {
                var result = suggestion.get();
                aiSource = "gemini";
                explanation = result.explanation();
                focusNote = result.focusNote();
                if (!result.preferred().equals(firstPass.settings().preferred())) {
                    chosen = TimetableScheduler.generate(
                        firstPass.settings(), routine, career, activityLog, targetDateKey, targetDayIndex, result.preferred()
                    );
                }
            }
        }

        GoldenRecommendation golden = buildGoldenRecommendation(career, chosen.settings(), chosen.settings().learning());
        return new TimetableResponse(
            account.experience(),
            false,
            true,
            true,
            chosen.sufficientTime(),
            chosen.settings(),
            chosen.week(),
            activityLog,
            reschedules,
            chosen.warnings(),
            golden,
            explanation,
            focusNote,
            aiSource
        );
    }

    private GoldenRecommendation buildGoldenRecommendation(ActiveCareerPlan career, SettingsDto settings, int minutes) {
        if (career == null && settings.learning() <= 0) return null;
        String careerId = career != null ? career.careerId() : "general-focus";
        String careerTitle = career != null ? career.careerTitle() : Optional.ofNullable(settings.goal()).orElse("Career skills");
        String conceptId = career != null ? career.conceptId() : "core-practice";
        String conceptTitle = career != null ? career.conceptTitle() : careerTitle;
        String milestone = career != null ? career.milestone() : "Complete one focused practice exercise.";
        List<ResourceRef> refs = career != null
            ? career.resources().stream().map(r -> new ResourceRef(r.provider(), r.title(), r.url(), r.method())).toList()
            : List.of();
        int recommendedMinutes = Math.max(15, minutes > 0 ? minutes : (career != null ? career.recommendedMinutes() : 45));
        return new GoldenRecommendation(
            careerId,
            careerTitle,
            conceptId,
            conceptTitle,
            milestone,
            settings.preferred(),
            recommendedMinutes,
            settings.learningCourse(),
            settings.learningVideo(),
            refs,
            "Prioritizes " + conceptTitle + " during your " + settings.preferred() + " window while keeping sleep protected."
        );
    }

    private String buildRuleExplanation(DraftOutcome draft, ActiveCareerPlan career) {
        if (!draft.sufficientTime() && !draft.warnings().isEmpty()) {
            return "Placed your fixed commitments and sleep first, then fit "
                + draft.weekdayFreeMinutes() + " daily free min with warnings for tight slots.";
        }
        if (career != null) {
            return "Scheduled your Golden Study Block for " + career.conceptTitle()
                + " in your " + draft.settings().preferred() + " window with balanced breaks.";
        }
        return "Balanced daily study, breaks, and recreational screen limits while protecting sleep.";
    }

    private SettingsDto extractSettings(Account account, JsonNode workspace) {
        JsonNode s = workspace.path("timetable").path("settings");
        JsonNode profile = workspace.path("profile");
        String wake = validClockOrDefault(s.path("wake").asString(""), switch (account.experience()) {
            case "genX" -> "06:30";
            case "freely" -> "07:30";
            default -> "07:00";
        });
        String sleep = validClockOrDefault(s.path("sleep").asString(""), switch (account.experience()) {
            case "genZ", "genX" -> "22:30";
            default -> "23:00";
        });
        int learning = s.path("learning").isIntegralNumber() ? clamp(s.path("learning").asInt(), 0, 240)
            : (account.experience().equals("millennial") ? 45 : account.experience().equals("genX") ? 40 : 45);
        int recreation = s.path("recreation").isIntegralNumber() ? clamp(s.path("recreation").asInt(), 0, 240)
            : (account.experience().equals("genX") ? 30 : 45);
        int commute = s.path("commute").isIntegralNumber() ? clamp(s.path("commute").asInt(), 0, 180) : 0;
        String pref = s.path("preferred").asString("");
        if (!List.of("morning", "afternoon", "evening").contains(pref)) {
            pref = account.experience().equals("genX") ? "morning"
                : account.experience().equals("freely") ? "afternoon" : "evening";
        }
        List<CommitmentInput> commitments = new ArrayList<>();
        if (s.path("commitments").isArray()) {
            for (JsonNode c : s.path("commitments")) {
                String label = c.path("label").asString("").strip();
                String start = c.path("start").asString("");
                String end = c.path("end").asString("");
                List<Integer> days = new ArrayList<>();
                for (JsonNode d : c.path("days")) {
                    if (d.isIntegralNumber() && d.asInt() >= 0 && d.asInt() <= 6) days.add(d.asInt());
                }
                if (!label.isBlank() && TimetableScheduler.parseClock(start) >= 0
                        && TimetableScheduler.parseClock(end) >= 0 && !days.isEmpty()) {
                    commitments.add(new CommitmentInput(label, start, end, days));
                }
            }
        }
        String goal = nullableText(s.path("goal").asString(""), profile.path("target").asString(""), 80);
        String routineTz = nullableText(workspace.path("routine").path("timeZone").asString(""), "UTC", 80);
        String timeZone = nullableText(s.path("timeZone").asString(""), routineTz, 80);
        String course = s.has("learningCourse") ? nullableText(s.path("learningCourse").asString(""), null, 20) : null;
        String video = s.has("learningVideo") ? nullableText(s.path("learningVideo").asString(""), null, 11) : null;
        return new SettingsDto(wake, sleep, learning, recreation, commute, pref, commitments, goal, timeZone, course, video);
    }

    private RoutineAnswersInput extractRoutine(JsonNode workspace) {
        JsonNode answers = workspace.path("routine").path("answers");
        if (!answers.isObject() || answers.isEmpty()) return null;
        try {
            return json.treeToValue(answers, RoutineAnswersInput.class);
        } catch (Exception ignored) {
            return null;
        }
    }

    private RoutineAnswersInput mergeRegenerateOverrides(RegenerateRequest req, SettingsDto base, RoutineAnswersInput current) {
        String period = req.preferred() != null ? req.preferred()
            : (current != null && current.period() != null ? current.period() : base.preferred());
        return new RoutineAnswersInput(
            current != null && current.goal() != null ? current.goal() : base.goal(),
            current != null ? current.interests() : null,
            current != null ? current.level() : null,
            current != null ? current.status() : null,
            current != null && current.wake() != null ? current.wake() : base.wake(),
            current != null ? current.morning() : null,
            current != null && current.commitments() != null ? current.commitments() : base.commitments(),
            current != null && current.commute() != null ? current.commute() : Integer.valueOf(base.commute()),
            current != null ? current.home() : null,
            current != null ? current.lunch() : null,
            current != null ? current.coaching() : null,
            current != null ? current.sessions() : null,
            req.study() != null ? req.study() : (current != null ? current.study() : null),
            current != null ? current.exam() : null,
            req.learning() != null ? req.learning() : (current != null && current.career() != null ? current.career() : Integer.valueOf(base.learning())),
            period,
            req.recreation() != null ? req.recreation() : (current != null && current.browsing() != null ? current.browsing() : Integer.valueOf(base.recreation())),
            req.game() != null ? req.game() : (current != null ? current.game() : null),
            current != null ? current.personal() : null,
            current != null ? current.dinner() : null,
            current != null && current.sleep() != null ? current.sleep() : base.sleep(),
            req.weekend() != null ? req.weekend() : (current != null ? current.weekend() : null),
            req.weekendMinutes() != null ? req.weekendMinutes() : (current != null ? current.weekendMinutes() : null)
        );
    }

    private List<List<ActivityDto>> hydrateWeek(
        JsonNode weekNode,
        Map<String, String> activityLog,
        String targetDate,
        int targetDayIndex,
        Map<String, PersistedSlotMeta> dbMeta
    ) {
        List<List<ActivityDto>> result = new ArrayList<>(7);
        for (int day = 0; day < 7; day++) {
            JsonNode rows = weekNode.path(day);
            List<ActivityDto> list = new ArrayList<>();
            int idx = 0;
            for (JsonNode row : rows) {
                String start = row.path("start").asString("00:00");
                String end = row.path("end").asString("00:00");
                String kind = row.path("kind").asString("routine");
                String label = row.path("label").asString("Activity");
                String category = row.has("category") && !row.path("category").isNull() ? row.path("category").asString(null) : null;
                String slotKey = "d" + day + "-i" + idx;
                String entryPrefix = "slot:" + day + ":" + idx + ":" + start + "-" + end;
                PersistedSlotMeta meta = dbMeta.get(entryPrefix);

                ConceptRef concept = null;
                if (row.path("learningConcept").isObject()) {
                    concept = new ConceptRef(
                        row.path("learningConcept").path("id").asString(""),
                        row.path("learningConcept").path("title").asString("")
                    );
                } else if (meta != null) {
                    concept = meta.concept();
                }

                ResourceRef resource = null;
                if (row.path("resource").isObject()) {
                    JsonNode res = row.path("resource");
                    resource = new ResourceRef(res.path("provider").asString(""), res.path("title").asString(""),
                        res.path("url").asString(""), res.path("method").asString(null));
                } else if (meta != null) {
                    resource = meta.resource();
                }

                String status = "scheduled";
                if (day == targetDayIndex) {
                    status = activityLog.getOrDefault(targetDate + "|" + start + "|" + end + "|" + kind, "scheduled");
                }
                String activityId = meta != null && meta.activityId() != null ? meta.activityId() : slotKey;
                list.add(new ActivityDto(activityId, slotKey, start, end, label, kind, category, concept, resource, status));
                idx++;
            }
            result.add(list);
        }
        return result;
    }

    private ObjectNode toTimetableWorkspaceNode(
        SettingsDto settings,
        List<List<ActivityDto>> week,
        Map<String, String> activityLog,
        Map<String, Integer> reschedules
    ) {
        ObjectNode root = json.createObjectNode();
        ObjectNode settingsNode = json.createObjectNode();
        settingsNode.put("wake", settings.wake());
        settingsNode.put("sleep", settings.sleep());
        settingsNode.put("learning", settings.learning());
        settingsNode.put("recreation", settings.recreation());
        settingsNode.put("commute", settings.commute());
        settingsNode.put("preferred", settings.preferred());
        if (settings.goal() != null && !settings.goal().isBlank()) settingsNode.put("goal", settings.goal());
        if (settings.timeZone() != null && !settings.timeZone().isBlank()) settingsNode.put("timeZone", settings.timeZone());
        if (settings.learningCourse() != null && !settings.learningCourse().isBlank()) settingsNode.put("learningCourse", settings.learningCourse());
        if (settings.learningVideo() != null && !settings.learningVideo().isBlank()) settingsNode.put("learningVideo", settings.learningVideo());
        ArrayNode commits = json.createArrayNode();
        for (CommitmentInput c : settings.commitments()) {
            ObjectNode cNode = json.createObjectNode();
            cNode.put("label", c.label());
            cNode.put("start", c.start());
            cNode.put("end", c.end());
            ArrayNode dNode = json.createArrayNode();
            for (Integer d : c.days()) dNode.add(d);
            cNode.set("days", dNode);
            commits.add(cNode);
        }
        settingsNode.set("commitments", commits);
        root.set("settings", settingsNode);

        ArrayNode weekArr = json.createArrayNode();
        for (List<ActivityDto> dayRows : week) {
            ArrayNode dayArr = json.createArrayNode();
            for (ActivityDto row : dayRows) {
                ObjectNode rNode = json.createObjectNode();
                rNode.put("start", row.start());
                rNode.put("end", row.end());
                rNode.put("label", row.label());
                rNode.put("kind", row.kind());
                if (row.category() != null && !row.category().isBlank()) rNode.put("category", row.category());
                if (row.learningConcept() != null) {
                    ObjectNode cNode = json.createObjectNode();
                    cNode.put("id", row.learningConcept().id());
                    cNode.put("title", row.learningConcept().title());
                    rNode.set("learningConcept", cNode);
                }
                if (row.resource() != null) {
                    ObjectNode resNode = json.createObjectNode();
                    resNode.put("provider", row.resource().provider());
                    resNode.put("title", row.resource().title());
                    resNode.put("url", row.resource().url());
                    if (row.resource().method() != null) resNode.put("method", row.resource().method());
                    rNode.set("resource", resNode);
                }
                dayArr.add(rNode);
            }
            weekArr.add(dayArr);
        }
        root.set("week", weekArr);

        ObjectNode logObj = json.createObjectNode();
        activityLog.forEach(logObj::put);
        root.set("activityLog", logObj);

        if (!reschedules.isEmpty()) {
            ObjectNode rObj = json.createObjectNode();
            reschedules.forEach(rObj::put);
            root.set("reschedules", rObj);
        }
        return root;
    }

    private void saveRoutineSnapshot(AccountStore store, Account account, SettingsDto settings, RoutineAnswersInput routine) {
        JsonNode existing = account.workspace().path("routine");
        ObjectNode root = existing.isObject() ? (ObjectNode) existing.deepCopy() : json.createObjectNode();
        if (!root.has("done")) root.set("done", json.createArrayNode());
        if (!root.has("cursor")) root.put("cursor", "preview");
        root.put("timeZone", settings.timeZone() != null && !settings.timeZone().isBlank() ? settings.timeZone() : "UTC");
        ObjectNode mergedAnswers = root.path("answers").isObject()
            ? (ObjectNode) root.path("answers").deepCopy()
            : json.createObjectNode();
        JsonNode patch = json.valueToTree(routine);
        for (var entry : patch.properties()) {
            if (!entry.getValue().isNull()) {
                mergedAnswers.set(entry.getKey(), entry.getValue());
            }
        }
        root.set("answers", mergedAnswers);
        store.save(account.email(), "routine", root);
    }

    private record SlotLocation(int day, int index) {}

    private SlotLocation resolveSlotLocation(String email, String rawId, JsonNode weekNode) {
        Matcher tokenMatch = SLOT_TOKEN.matcher(rawId);
        if (tokenMatch.matches()) {
            return new SlotLocation(Integer.parseInt(tokenMatch.group(1)), Integer.parseInt(tokenMatch.group(2)));
        }
        if (DIGITS.matcher(rawId).matches()) {
            JdbcTemplate jdbc = jdbcs.getIfAvailable();
            if (jdbc != null) {
                long activityId = Long.parseLong(rawId);
                List<String> keys = jdbc.query(
                    """
                    SELECT ta.entry_key
                    FROM timetable_activity ta
                    JOIN user_account ua ON ua.id = ta.user_id
                    WHERE ta.id = ? AND ua.email = ?
                    """,
                    (rs, rowNum) -> rs.getString("entry_key"),
                    activityId, email
                );
                if (!keys.isEmpty()) {
                    String[] parts = keys.get(0).split(":");
                    if (parts.length >= 3 && "slot".equals(parts[0])) {
                        return new SlotLocation(Integer.parseInt(parts[1]), Integer.parseInt(parts[2]));
                    }
                }
            }
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Timetable activity was not found.");
    }

    private void updateNormalizedSlotStatus(String email, int day, int index, String date, String status, String logKey) {
        JdbcTemplate jdbc = jdbcs.getIfAvailable();
        if (jdbc == null) return;
        jdbc.update(
            """
            UPDATE timetable_activity ta
            JOIN user_account ua ON ua.id = ta.user_id
            SET ta.completion_status = ?, ta.activity_date = ?
            WHERE ua.email = ? AND ta.entry_key LIKE ?
            """,
            status, LocalDate.parse(date), email, "slot:" + day + ":" + index + ":%"
        );
        if ("scheduled".equals(status)) {
            jdbc.update(
                """
                DELETE ta FROM timetable_activity ta
                JOIN user_account ua ON ua.id = ta.user_id
                WHERE ua.email = ? AND ta.entry_key = ?
                """,
                email, "log:" + logKey
            );
        }
    }

    private Map<String, PersistedSlotMeta> loadSlotMetadata(String email) {
        JdbcTemplate jdbc = jdbcs.getIfAvailable();
        if (jdbc == null) return Map.of();
        Map<String, PersistedSlotMeta> map = new LinkedHashMap<>();
        jdbc.query(
            """
            SELECT ta.id, ta.entry_key, ta.concept_id, ta.concept_title,
                   ta.resource_title, ta.resource_url, ta.resource_provider
            FROM timetable_activity ta
            JOIN user_account ua ON ua.id = ta.user_id
            WHERE ua.email = ? AND ta.entry_key LIKE 'slot:%'
            """,
            rs -> {
                String cId = rs.getString("concept_id");
                String cTitle = rs.getString("concept_title");
                ConceptRef concept = cId != null && cTitle != null ? new ConceptRef(cId, cTitle) : null;
                String rTitle = rs.getString("resource_title");
                String rUrl = rs.getString("resource_url");
                String rProv = rs.getString("resource_provider");
                ResourceRef resource = rTitle != null && rUrl != null
                    ? new ResourceRef(rProv != null ? rProv : "Resource", rTitle, rUrl, null)
                    : null;
                map.put(rs.getString("entry_key"), new PersistedSlotMeta(String.valueOf(rs.getLong("id")), concept, resource));
            },
            email
        );
        return map;
    }

    private Account requireAccount(String email) {
        return requireStore().find(email)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to continue."));
    }

    private AccountStore requireStore() {
        AccountStore store = stores.getIfAvailable();
        if (store == null || !store.available()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Timetable storage is unavailable.");
        }
        return store;
    }

    private static Map<String, String> extractActivityLog(JsonNode node) {
        Map<String, String> log = new LinkedHashMap<>();
        if (node.isObject()) {
            for (var entry : node.properties()) {
                log.put(entry.getKey(), entry.getValue().asString("scheduled"));
            }
        }
        return log;
    }

    private static Map<String, Integer> extractReschedules(JsonNode node) {
        Map<String, Integer> map = new LinkedHashMap<>();
        if (node.isObject()) {
            for (var entry : node.properties()) {
                if (entry.getValue().isIntegralNumber()) {
                    map.put(entry.getKey(), entry.getValue().asInt());
                }
            }
        }
        return map;
    }

    private static List<List<ActivityDto>> emptyWeek() {
        List<List<ActivityDto>> week = new ArrayList<>(7);
        for (int i = 0; i < 7; i++) week.add(List.of());
        return week;
    }

    private static LocalDate todayFor(String timeZone) {
        try {
            return LocalDate.now(ZoneId.of(timeZone == null || timeZone.isBlank() ? "UTC" : timeZone));
        } catch (Exception ex) {
            return LocalDate.now(ZoneId.of("UTC"));
        }
    }

    private static String validClockOrDefault(String value, String fallback) {
        return TimetableScheduler.parseClock(value) >= 0 ? value : fallback;
    }

    private static int clamp(int val, int min, int max) {
        return Math.max(min, Math.min(max, val));
    }

    private static String nullableText(String candidate, String fallback, int max) {
        String resolved = candidate != null && !candidate.isBlank() ? candidate.strip() : fallback;
        if (resolved == null || resolved.isBlank()) return null;
        return resolved.length() > max ? resolved.substring(0, max) : resolved;
    }
}
