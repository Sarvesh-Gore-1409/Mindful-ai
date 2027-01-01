package com.mindfulstep.backend.career;

import com.mindfulstep.backend.career.CareerModels.*;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

@Service
public class CareerTimetableBridge {
    private static final Map<String, TrackExtras> TRACK_EXTRAS = Map.of(
        "software", new TrackExtras("cs50", "8mYU621bWLk"),
        "games", new TrackExtras("godot", "S8lMTwSRoRg"),
        "design", new TrackExtras("keyframes", "c9Wg6Cb_YlU"),
        "data", new TrackExtras("python", "LHBE6Q9XlzI"),
        "projects", new TrackExtras("mdn", "XKHEtdqhLK8"),
        "marketing", new TrackExtras("mdn", "hY7m5jjJ9mM"),
        "cyber", new TrackExtras("cisa", "U_P23SqJaDc"),
        "animation", new TrackExtras("keyframes", "pB9Y1a78RPE")
    );

    private final CareerCatalog catalog;
    private final ObjectProvider<CareerGuidanceStore> stores;

    CareerTimetableBridge(CareerCatalog catalog, ObjectProvider<CareerGuidanceStore> stores) {
        this.catalog = catalog;
        this.stores = stores;
    }

    public record ResourceRef(String provider, String title, String url, String method) {}

    public record ActiveCareerPlan(
        String careerId,
        String careerTitle,
        String conceptId,
        String conceptTitle,
        String milestone,
        int recommendedMinutes,
        String learningCourse,
        String learningVideo,
        List<ResourceRef> resources
    ) {}

    public record ResourceTopic(String careerId, String careerTitle, String conceptId, String title, String level,
                                String exercise, String milestone, String assessment, List<ResourceRef> resources) {}

    public List<ResourceTopic> resourceTopics() {
        return catalog.paths.stream().flatMap(path -> path.concepts().stream().map(concept -> resourceTopic(path, concept)))
            .toList();
    }

    private static ResourceTopic resourceTopic(Path path, Concept concept) {
        return new ResourceTopic(path.id(), path.title(), concept.id(), concept.title(), concept.level(),
            concept.exercise(), concept.milestone(), concept.assessment().question(), concept.resources().stream()
                .map(resource -> new ResourceRef(resource.provider(), resource.title(), resource.url(), resource.method().name()))
                .toList());
    }

    private record TrackExtras(String course, String video) {}

    public Optional<ActiveCareerPlan> resolve(String email, JsonNode workspace) {
        CareerGuidanceStore store = stores.getIfAvailable();
        if (store != null && email != null) {
            State state = store.read(email);
            Path selectedPath = state.selectedCareerId() != null ? catalog.find(state.selectedCareerId()) : null;
            if (selectedPath != null) {
                Roadmap roadmap = state.roadmaps().get(selectedPath.id());
                return Optional.of(fromPathAndRoadmap(selectedPath, roadmap));
            }
            if (!state.recommendations().isEmpty()) {
                Path recPath = catalog.find(state.recommendations().get(0).id());
                if (recPath != null) {
                    return Optional.of(fromPathAndRoadmap(recPath, null));
                }
            }
        }

        String profilePath = firstNonBlank(
            workspace.path("profile").path("path").asString(""),
            workspace.path("profile").path("genZJourney").path("answers").path("career").asString(""),
            workspace.path("routine").path("answers").path("goal").asString(""),
            workspace.path("profile").path("target").asString("")
        );
        if (profilePath.isBlank()) {
            return Optional.empty();
        }
        Path matched = matchCatalog(profilePath);
        if (matched != null) {
            return Optional.of(fromPathAndRoadmap(matched, null));
        }
        String slug = slugify(profilePath);
        return Optional.of(new ActiveCareerPlan(
            slug,
            profilePath,
            slug + "-core",
            profilePath,
            "Build a focused starter exercise for " + profilePath,
            45,
            "python",
            "8mYU621bWLk",
            List.of()
        ));
    }

    private ActiveCareerPlan fromPathAndRoadmap(Path path, Roadmap roadmap) {
        Concept chosen = path.concepts().get(0);
        int estimatedMinutes = chosen.baseMinutes();
        if (roadmap != null && !roadmap.lessons().isEmpty()) {
            Lesson nextLesson = roadmap.lessons().stream()
                .filter(lesson -> lesson.status() != Progress.completed)
                .findFirst()
                .orElse(roadmap.lessons().get(0));
            chosen = nextLesson.concept();
            estimatedMinutes = Math.max(15, Math.min(180, roadmap.sessionMinutes()));
        }
        List<ResourceRef> refs = chosen.resources().stream()
            .map(res -> new ResourceRef(res.provider(), res.title(), res.url(), res.method().name()))
            .toList();
        TrackExtras extras = TRACK_EXTRAS.getOrDefault(path.id(), new TrackExtras("python", "8mYU621bWLk"));
        return new ActiveCareerPlan(
            path.id(),
            path.title(),
            chosen.id(),
            chosen.title(),
            chosen.milestone(),
            Math.max(15, Math.min(180, estimatedMinutes)),
            extras.course(),
            extras.video(),
            refs
        );
    }

    private Path matchCatalog(String raw) {
        String lower = raw.strip().toLowerCase(Locale.ROOT);
        for (Path path : catalog.paths) {
            if (path.id().equals(lower) || path.title().toLowerCase(Locale.ROOT).contains(lower)
                    || lower.contains(path.title().toLowerCase(Locale.ROOT))
                    || lower.contains(path.id())) {
                return path;
            }
        }
        if (lower.contains("web") || lower.contains("coding") || lower.contains("program") || lower.contains("backend")) {
            return catalog.find("software");
        }
        if (lower.contains("game")) return catalog.find("games");
        if (lower.contains("ui") || lower.contains("ux")) return catalog.find("design");
        if (lower.contains("analytics") || lower.contains("ml") || lower.contains("ai")) return catalog.find("data");
        if (lower.contains("security")) return catalog.find("cyber");
        if (lower.contains("video") || lower.contains("3d") || lower.contains("motion")) return catalog.find("animation");
        if (lower.contains("product") || lower.contains("manage")) return catalog.find("projects");
        if (lower.contains("growth") || lower.contains("seo") || lower.contains("social")) return catalog.find("marketing");
        return null;
    }

    private static String firstNonBlank(String... candidates) {
        for (String candidate : candidates) {
            if (candidate != null && !candidate.isBlank()) {
                return candidate.strip();
            }
        }
        return "";
    }

    private static String slugify(String value) {
        String clean = value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (clean.isEmpty()) return "career-focus";
        return clean.length() > 48 ? clean.substring(0, 48).replaceAll("-$", "") : clean;
    }
}
