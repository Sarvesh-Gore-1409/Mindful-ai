package com.mindfulstep.backend.career;

import static com.mindfulstep.backend.career.CareerModels.*;

import java.io.IOException;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
class CareerCatalog {
    static final Set<String> SUBJECTS = Set.of("computing", "mathematics", "science", "arts", "social-studies", "languages", "business");
    static final Set<String> INTERESTS = Set.of("technology", "analysis", "creative", "people", "business");
    final List<Path> paths;
    final List<String> skills;
    final List<Option> options;

    CareerCatalog(ObjectMapper json) throws IOException {
        try (var stream = new ClassPathResource("career/catalog.json").getInputStream()) {
            paths = Arrays.asList(json.readValue(stream, Path[].class));
        }
        skills = paths.stream().flatMap(path -> path.skills().stream()).distinct().sorted().toList();
        options = paths.stream().map(path -> new Option(path.id(), path.title())).toList();
    }

    Path find(String id) {
        return paths.stream().filter(path -> path.id().equals(id)).findFirst().orElse(null);
    }

    boolean accepts(Questionnaire answers) {
        return SUBJECTS.containsAll(answers.subjects()) && INTERESTS.containsAll(answers.interests())
            && skills.containsAll(answers.skills()) && ("explore".equals(answers.aspiration()) || find(answers.aspiration()) != null);
    }

    List<Path> shortlist(Questionnaire answers) {
        return paths.stream().sorted(Comparator.comparingInt((Path path) -> score(path, answers)).reversed())
            .limit(4).toList();
    }

    private int score(Path path, Questionnaire answers) {
        int aspiration = path.id().equals(answers.aspiration()) ? 12 : 0;
        int interest = answers.interests().contains(path.area()) ? 5 : 0;
        int subjects = (int) path.subjects().stream().filter(answers.subjects()::contains).count();
        int skills = (int) path.skills().stream().filter(answers.skills()::contains).count();
        int method = path.concepts().stream().anyMatch(concept -> concept.resources().stream().anyMatch(resource -> resource.method() == answers.method())) ? 1 : 0;
        return aspiration + interest + 3 * subjects + 2 * skills + method;
    }

    Recommendation recommendation(Path path, Questionnaire answers, String experience) {
        var matched = path.subjects().stream().filter(answers.subjects()::contains).sorted()
            .map(subject -> subject.replace('-', ' ')).toList();
        var strengths = path.skills().stream().filter(answers.skills()::contains).toList();
        var gaps = path.skills().stream().filter(skill -> !answers.skills().contains(skill)).toList();
        String fit;
        if (path.id().equals(answers.aspiration())) {
            fit = "Matches the direction you want to explore.";
        } else if (!matched.isEmpty()) {
            fit = "Uses your interest in " + String.join(", ", matched) + ".";
        } else if (answers.interests().contains(path.area())) {
            fit = "Connects with your interest in " + path.area() + ".";
        } else {
            fit = "Try the first project to see whether the work interests you.";
        }
        if (!strengths.isEmpty()) fit += " Build on " + String.join(", ", strengths) + ".";
        fit += " " + switch (experience) {
            case "genZ" -> "Try a small project while exploring study routes.";
            case "millennial" -> "Use a portfolio project to show transferable skills during a transition.";
            case "genX" -> "Build on prior experience and choose a pace that fits existing responsibilities.";
            default -> "Try one short module before committing to a longer learning path.";
        };
        var degrees = path.degrees().stream().map(field -> degree(field, answers.education())).toList();
        var resources = path.concepts().stream().flatMap(concept -> concept.resources().stream()).distinct().toList();
        return new Recommendation(path.id(), path.title(), fit, path.skills(), gaps,
            "Start with the listed skills and project evidence. Job and formal qualification requirements vary by employer and region.",
            degrees, resources, path.concepts().get(path.concepts().size() - 1).milestone());
    }

    private Degree degree(String field, Education education) {
        return switch (education) {
            case school -> new Degree(field, "Undergraduate field", "Plan for completion of secondary education before exploring admission.", "future");
            case undergraduate, postgraduate -> new Degree(field, "Postgraduate field",
                "Check the institution's degree, subject, and other entry requirements for your prior qualification.", "verify");
            case secondary, diploma -> new Degree(field, "Undergraduate field",
                "Check subject prerequisites and whether the institution recognizes your school or diploma qualification.", "verify");
            case unspecified -> new Degree(field, "Undergraduate field",
                "Add your academic qualification to see a more relevant route.", "unknown");
        };
    }
}
