package com.mindfulstep.backend.resources;

import static com.mindfulstep.backend.resources.ResourceModels.*;

import com.mindfulstep.backend.account.AccountStore.Account;
import com.mindfulstep.backend.career.CareerTimetableBridge;
import com.mindfulstep.backend.career.CareerTimetableBridge.ResourceTopic;
import com.mindfulstep.backend.timetable.TimetableModels.ConceptRef;
import com.mindfulstep.backend.timetable.TimetableModels.ResourceRef;
import com.mindfulstep.backend.timetable.TimetableModels.TimetableResponse;
import com.mindfulstep.backend.timetable.TimetableService;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
class EducationalResources {
    private static final Set<String> LANGUAGES = Set.of("en", "hi", "ta", "te", "es", "fr");
    private static final List<String> LEVELS = List.of("beginner", "intermediate", "advanced");
    private static final Course KHAN = new Course("khan-stats", "Statistics and probability", "Khan Academy",
        "https://www.khanacademy.org/math/statistics-probability", "practice", "en", "Free lessons and exercises",
        "No certification offered for these lessons");
    private final CareerTimetableBridge bridge;
    private final YouTubeCatalog youtube;
    private final SavedResourceStore saved;
    private final TimetableService timetables;
    private final List<ResourceTopic> topics;
    private final Map<String, Course> courses = new LinkedHashMap<>();

    EducationalResources(CareerTimetableBridge bridge, YouTubeCatalog youtube, SavedResourceStore saved,
                         TimetableService timetables) {
        this.bridge = bridge;
        this.youtube = youtube;
        this.saved = saved;
        this.timetables = timetables;
        this.topics = bridge.resourceTopics();
        courses.put(KHAN.id(), KHAN);
        for (var topic : topics) {
            for (var reference : topic.resources()) {
                String id = courseKey(reference.url());
                String certification;
                if (reference.provider().contains("NPTEL")) certification = "A proctored certificate exam may have a fee";
                else if ("Harvard CS50".equals(reference.provider())) certification = "Optional verified edX certificate may cost extra";
                else if ("freeCodeCamp".equals(reference.provider())) certification = "Free certification after completing the program requirements";
                else certification = "Free material; certification is not included";
                courses.putIfAbsent(id, new Course(id, reference.title(), reference.provider(), reference.url(),
                    reference.method(), "en", "Free access to the linked material", certification));
            }
        }
    }

    VideoView videos(Account account, Criteria criteria) {
        var topic = resolve(account, criteria.careerId(), criteria.conceptId(), criteria.topicTitle());
        var detail = describe(topic, criteria);
        int reserved = reservedMinutes(criteria.minutes());
        var fallback = forTopic(topic, criteria.objective());
        if (criteria.minutes() <= reserved) {
            return new VideoView(detail, criteria.minutes(), reserved, "no-fit", List.of(), fallback);
        }
        String level = detail.level();
        String lessonType = switch (criteria.objective()) {
            case learn -> "tutorial";
            case practice -> "worked example";
            case revise -> "review";
        };
        String query = topic.careerTitle() + " " + topic.title() + " " + level + " " + lessonType;
        var result = youtube.search(new YouTubeCatalog.SearchKey(query, criteria.language()));
        var fit = result.videos().stream()
            .filter(video -> video.durationSeconds() <= (criteria.minutes() - reserved) * 60)
            .filter(video -> video.language() == null || video.language().split("-", 2)[0].equals(criteria.language()))
            .sorted(java.util.Comparator.comparing(video -> video.language() == null))
            .limit(2).map(video -> video.withObjective(detail.learningObjective())).toList();
        String source = "youtube".equals(result.source()) && fit.isEmpty() ? "no-fit" : result.source();
        return new VideoView(detail, criteria.minutes(), reserved, source, fit, fallback);
    }

    CourseView courses(Account account, Criteria criteria) {
        var topic = resolve(account, criteria.careerId(), criteria.conceptId(), criteria.topicTitle());
        return new CourseView(describe(topic, criteria), forTopic(topic, criteria.objective()));
    }

    List<SavedView> saved(Account account) {
        var rows = saved.list(account.email());
        var videos = youtube.lookup(rows.stream().filter(row -> row.kind() == Kind.video).map(SavedRow::key).toList());
        return rows.stream().map(row -> {
            var video = videos.get(row.key());
            var course = row.kind() == Kind.course ? courses.get(row.key()) : null;
            return new SavedView(row.id(), row.kind(), row.key(),
                row.kind() == Kind.video ? YouTubeCatalog.url(row.key()) : course == null ? null : course.url(),
                video != null ? video.title() : course != null ? course.title() : row.kind() == Kind.video ? "Saved YouTube video" : "Archived course",
                row.kind() == Kind.video ? "YouTube" : course != null ? course.provider() : "Course catalog",
                video, course, row.savedAt(), row.completedAt());
        }).toList();
    }

    List<SavedView> save(Account account, Selection input) {
        if (input.kind() == Kind.video) requireVideo(input.resourceId());
        else requireCourse(input.resourceId());
        saved.save(account.email(), input.kind(), input.resourceId());
        return saved(account);
    }

    List<SavedView> remove(Account account, UUID id) {
        if (!saved.delete(account.email(), id)) throw unavailableResource();
        return saved(account);
    }

    List<SavedView> complete(Account account, UUID id, boolean completed) {
        if (!saved.complete(account.email(), id, completed)) throw unavailableResource();
        return saved(account);
    }

    TimetableResponse attach(Account account, Attachment input) {
        var topic = resolve(account, null, input.conceptId(), null);
        ResourceRef ref;
        int seconds = 0;
        if (input.kind() == Kind.video) {
            Video video = requireVideo(input.resourceId());
            seconds = video.durationSeconds();
            // Keep the learner's link, and refresh YouTube metadata from the API instead of persisting it.
            ref = new ResourceRef("YouTube", "Study video on YouTube", video.url(), "video");
        } else {
            Course course = requireCourse(input.resourceId());
            ref = new ResourceRef(course.provider(), course.title(), course.url(), course.method());
        }
        return timetables.attachResource(account.email(), input.slotKey(), input.start(), input.end(),
            input.previousResourceUrl(), ref, new ConceptRef(topic.conceptId(), topic.title()), seconds);
    }

    private Video requireVideo(String id) {
        if (!YouTubeCatalog.validId(id)) throw unavailableResource();
        var result = youtube.lookup(List.of(id)).get(id);
        if (result == null) throw unavailableResource();
        return result;
    }

    private Course requireCourse(String id) {
        var result = courses.get(id);
        if (result == null) throw unavailableResource();
        return result;
    }

    private ResourceTopic resolve(Account account, String careerId, String conceptId, String topicTitle) {
        if (conceptId != null) {
            return topics.stream().filter(topic -> topic.conceptId().equals(conceptId)
                && (careerId == null || topic.careerId().equals(careerId))).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a supported learning concept."));
        }
        if (topicTitle != null && !topicTitle.isBlank()) {
            String knownId = switch (topicTitle.strip().toLowerCase(java.util.Locale.ROOT)) {
                case "java", "python", "javascript", "variables", "loops" -> "software-programming";
                case "html and css", "flexbox", "react" -> "software-web";
                case "java and spring boot", "rest apis", "testing" -> "software-testing";
                case "game loops", "game engines", "scenes and nodes" -> "games-logic";
                case "input and movement", "game physics" -> "games-movement";
                case "network fundamentals", "dns", "online safety" -> "cyber-hygiene";
                case "model evaluation", "bias and variance" -> "data-statistics";
                default -> "";
            };
            var titled = topics.stream().filter(topic -> (careerId == null || careerId.equals(topic.careerId()))
                && (knownId.equals(topic.conceptId()) || topic.title().equalsIgnoreCase(topicTitle.strip()))).findFirst();
            if (titled.isPresent()) return titled.get();
        }
        if (careerId == null) {
            var active = bridge.resolve(account.email(), account.workspace()).orElse(null);
            if (active != null) {
                var chosen = topics.stream().filter(topic -> topic.conceptId().equals(active.conceptId())).findFirst();
                if (chosen.isPresent()) return chosen.get();
            }
            return topics.get(0);
        }
        return topics.stream().filter(topic -> topic.careerId().equals(careerId)).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a supported career."));
    }

    private List<Course> forTopic(ResourceTopic topic, Objective objective) {
        var ranked = new LinkedHashMap<String, Course>();
        for (var reference : topic.resources()) {
            String key = courseKey(reference.url());
            ranked.putIfAbsent(key, courses.get(key));
        }
        if ("data".equals(topic.careerId())) ranked.put(KHAN.id(), KHAN);
        for (var other : topics) {
            if (!topic.careerId().equals(other.careerId())) continue;
            for (var resource : other.resources()) {
                String key = courseKey(resource.url());
                ranked.putIfAbsent(key, courses.get(key));
            }
        }
        return ranked.values().stream().sorted(java.util.Comparator.comparing(
            course -> objective != Objective.practice || !"practice".equals(course.method())
        )).limit(3).toList();
    }

    static Criteria criteria(String career, String concept, String topicTitle, String level, String language, int minutes, Objective objective) {
        if (minutes < 5 || minutes > 240 || !LANGUAGES.contains(language)
                || (level != null && !LEVELS.contains(level)) || (topicTitle != null && topicTitle.length() > 90)
                || (career != null && !career.matches("[a-z0-9-]{1,64}"))
                || (concept != null && !concept.matches("[a-z0-9-]{1,64}"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check the study time, language, level, and learning concept.");
        }
        return new Criteria(career, concept, topicTitle, level, language, minutes, objective);
    }

    static int reservedMinutes(int minutes) {
        return Math.max(5, (minutes * 3 + 9) / 10);
    }

    private static Topic describe(ResourceTopic topic, Criteria request) {
        String focus = switch (request.objective()) {
            case learn -> "Explain " + topic.title().toLowerCase(java.util.Locale.ROOT) + " with an example.";
            case practice -> topic.exercise();
            case revise -> topic.assessment();
        };
        String level = request.level() == null ? topic.level().toLowerCase(java.util.Locale.ROOT) : request.level();
        return new Topic(topic.careerId(), topic.conceptId(), topic.title(), level, focus);
    }

    private static String courseKey(String url) {
        return UUID.nameUUIDFromBytes(url.getBytes(StandardCharsets.UTF_8)).toString();
    }

    private static ResponseStatusException unavailableResource() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "This resource is unavailable.");
    }
}
