package com.mindfulstep.backend.career;

import static com.mindfulstep.backend.career.CareerModels.*;

import com.mindfulstep.backend.account.RewardService;
import com.mindfulstep.backend.ai.AiServiceClient;
import com.mindfulstep.backend.ai.CareerAiRequest;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.Semaphore;
import java.util.function.Function;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
class CareerGuidance {
    private final CareerCatalog catalog;
    private final CareerGuidanceStore store;
    private final AiServiceClient ai;
    private final RewardService rewards;
    private final Semaphore aiSlots = new Semaphore(4);

    CareerGuidance(CareerCatalog catalog, CareerGuidanceStore store, AiServiceClient ai, RewardService rewards) {
        this.catalog = catalog;
        this.store = store;
        this.ai = ai;
        this.rewards = rewards;
    }

    Guidance read(String owner) {
        return view(store.read(owner));
    }

    Guidance recommend(String owner, String experience, Recommend request) {
        var answers = request.questionnaire();
        if (!catalog.accepts(answers)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose supported questionnaire options.");
        }
        var shortlist = catalog.shortlist(answers);
        var result = request.useGemini() ? personalize(owner, "recommend", experience, answers, shortlist, List.of()) : null;
        var ordered = result == null ? shortlist.subList(0, 2)
            : result.careerIds().stream().map(catalog::find).toList();
        var recommendations = ordered.stream().map(path -> catalog.recommendation(path, answers, experience)).toList();
        return view(store.update(owner, state -> state.recommended(answers, recommendations, source(result))));
    }

    Guidance select(String owner, Select request) {
        if (catalog.find(request.careerId()) == null) throw missing("That career option is unavailable.");
        return view(store.update(owner, state -> {
            if (!Objects.equals(state.selectedCareerId(), request.previousCareerId())) {
                throw conflict("Your confirmed career changed. Refresh and review your choice.");
            }
            return state.selected(request.careerId());
        }));
    }

    Guidance generate(String owner, String experience, Generate request) {
        var snapshot = store.read(owner);
        if (!request.careerId().equals(snapshot.selectedCareerId())) {
            throw conflict("Confirm this career before creating its roadmap.");
        }
        var answers = snapshot.questionnaire();
        if (answers == null) {
            throw conflict("Save the career questionnaire before generating a roadmap.");
        }
        var path = catalog.find(request.careerId());
        if (path == null) throw missing("That career option is unavailable.");
        var result = request.useGemini() ? personalize(owner, "roadmap", experience, answers, List.of(path),
            path.concepts().stream().map(Concept::title).toList()) : null;
        return view(store.update(owner, state -> {
            if (!Objects.equals(snapshot.selectedCareerId(), state.selectedCareerId())
                    || !Objects.equals(answers, state.questionnaire())) {
                throw conflict("Your preferences changed. Review them and generate the roadmap again.");
            }
            return state.withRoadmap(buildRoadmap(path, answers, experience, state.roadmaps().get(path.id()), result));
        }));
    }

    @Transactional
    Guidance progress(String owner, String id, Progress status) {
        var result = view(store.update(owner, state -> {
            var current = state.roadmaps().get(state.selectedCareerId() == null ? "" : state.selectedCareerId());
            if (current == null || current.lessons().stream().noneMatch(lesson -> lesson.concept().id().equals(id))) {
                throw missing("This concept is unavailable in your active roadmap.");
            }
            var lessons = current.lessons().stream()
                .map(lesson -> lesson.concept().id().equals(id) ? lesson.withStatus(status) : lesson).toList();
            return state.withRoadmap(new Roadmap(current.careerId(), current.title(), current.weeklyMinutes(),
                current.sessionMinutes(), current.method(), current.emphasis(), current.estimatedWeeks(), lessons, current.source()));
        }));
        if (status == Progress.completed) rewards.completedConcept(owner, id);
        return result;
    }

    Roadmap buildRoadmap(Path path, Questionnaire answers, String experience, Roadmap prior, CareerAiRequest.Result result) {
        var previousProgress = prior == null ? java.util.Map.<String, Lesson>of()
            : prior.lessons().stream().collect(java.util.stream.Collectors.toMap(lesson -> lesson.concept().id(), lesson -> lesson));
        int typicalSession = switch (experience) {
            case "genZ" -> 20;
            case "millennial" -> 30;
            case "genX" -> 25;
            default -> 15;
        };
        String emphasis = result == null ? "balanced" : result.emphasis();
        int session = Math.min(answers.weeklyMinutes(), switch (emphasis) {
            case "short-sessions" -> 15;
            case "project-sessions" -> 45;
            default -> typicalSession;
        });
        String method = switch (answers.method()) {
            case video -> "Start with a short demonstration where available, then do the exercise.";
            case reading -> "Read or take notes first, then explain the concept in your own words.";
            case practice -> "Try the exercise first, then use the reference to check your work.";
        };
        boolean foundation = switch (path.id()) {
            case "software", "games" -> answers.skills().contains("Programming");
            case "design", "animation" -> answers.skills().contains("Design");
            case "data" -> answers.skills().contains("Spreadsheets");
            case "marketing" -> answers.skills().contains("Writing");
            case "projects" -> answers.skills().contains("Planning");
            case "cyber" -> answers.skills().contains("Networking");
            default -> false;
        };
        var lessons = path.concepts().stream().map(concept -> {
            boolean review = foundation && concept.prerequisiteIds().isEmpty();
            int minutes = review ? concept.baseMinutes() / 2 : concept.baseMinutes();
            var previous = previousProgress.get(concept.id());
            return new Lesson(concept, minutes, (minutes + session - 1) / session, review,
                previous == null ? Progress.not_started : previous.status(), previous == null ? null : previous.completedAt());
        }).toList();
        int totalMinutes = lessons.stream().mapToInt(Lesson::estimatedMinutes).sum();
        int weeks = (totalMinutes + answers.weeklyMinutes() - 1) / answers.weeklyMinutes();
        return new Roadmap(path.id(), path.title(), answers.weeklyMinutes(), session, method, emphasis, weeks, lessons, source(result));
    }

    private CareerAiRequest.Result personalize(String owner, String task, String experience, Questionnaire answers,
            List<Path> paths, List<String> concepts) {
        if (!aiSlots.tryAcquire()) return null;
        try {
            var choices = paths.stream().map(path -> new CareerAiRequest.Choice(path.id(), path.title(), path.skills())).toList();
            return ai.career(owner, new CareerAiRequest(task, experience, answers.education().name(), answers.subjects(),
                answers.interests(), answers.skills(), answers.aspiration(), answers.weeklyMinutes(), answers.method().name(),
                choices, concepts)).orElse(null);
        } finally {
            aiSlots.release();
        }
    }

    private Guidance view(State state) {
        var roadmap = state.selectedCareerId() == null ? null : state.roadmaps().get(state.selectedCareerId());
        return new Guidance(state.questionnaire(), state.selectedCareerId(), state.recommendations(),
            state.recommendationSource(), roadmap, catalog.options, catalog.skills);
    }

    private static String source(CareerAiRequest.Result result) {
        return result == null ? "rules" : "gemini";
    }

    private static ResponseStatusException missing(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
