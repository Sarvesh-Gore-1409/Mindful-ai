package com.mindfulstep.backend.account;

import com.mindfulstep.backend.account.GameRoundController.Answer;
import com.mindfulstep.backend.account.GameRoundController.Start;
import com.mindfulstep.backend.account.GameRoundController.Card;
import com.mindfulstep.backend.account.GameRoundController.Finish;
import com.mindfulstep.backend.account.persistence.WorkspaceNormalizationService;
import java.io.IOException;
import java.security.SecureRandom;
import java.time.*;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
class GameRoundService {
    private static final long STEP_MS = 250, MIN_ROUND_MS = 2_000, ROUND_MS = 900_000;
    private static final Set<String> ADVANCED = Set.of("skill-runner", "doomscroll-dragon");
    private static final Set<String> KNOWLEDGE = Set.of("snake-ladders", "knowledge-flyer", "cloud-jump",
        "skill-runner", "doomscroll-dragon");
    private static final Set<String> CAREERS = Set.of("animation", "software", "games", "design", "cyber", "data", "marketing", "projects");
    private static final int[] GRID = {1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1};
    private static final Set<Integer> BLANKS = Set.of(1, 2, 4, 7, 9, 10, 12, 15);
    private static final Map<Integer, Integer> LADDERS = Map.of(4,18,13,31,24,43,35,53,48,66,62,78,74,89,86,96);
    private static final Map<Integer, Integer> SNAKES = Map.of(21,8,38,25,55,41,71,58,84,70,94,79);
    private final SecureRandom random = new SecureRandom();
    private final JdbcTemplate jdbc;
    private final JdbcAccountStore accounts;
    private final ObjectMapper json;
    private final RewardService rewards;
    private final WorkspaceNormalizationService normalization;
    private final JsonNode catalog;

    GameRoundService(JdbcTemplate jdbc, JdbcAccountStore accounts, ObjectMapper json, RewardService rewards,
            WorkspaceNormalizationService normalization) throws IOException {
        this.jdbc = jdbc;
        this.accounts = accounts;
        this.json = json;
        this.rewards = rewards;
        this.normalization = normalization;
        try (var data = new ClassPathResource("games/questions.json").getInputStream()) {
            this.catalog = json.readTree(data);
        }
    }

    @Transactional
    Object start(String email, Start input) {
        var account = lockAccount(email);
        long now = System.currentTimeMillis();
        String game = input.game();
        if (!GenZWorkspaceRules.GAMES.containsKey(game) || (!isGenZ(account) && ADVANCED.contains(game))
                || Set.of("reaction-time", "flashcards").contains(game)) throw invalid("This game does not offer verified rounds.");
        var zone = isGenZ(account) ? arcade(account, input.lease(), now) : zone(input.zone());
        Long recent = jdbc.queryForObject("""
            SELECT COUNT(*) FROM verified_game_session WHERE user_id = ? AND started_ms > ?
            """, Long.class, account.id(), now - 60_000);
        if (recent != null && recent >= 12) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Wait before starting another round.");
        var challenge = challenge(input);
        var id = UUID.randomUUID();
        jdbc.update("UPDATE verified_game_session SET expires_ms = ? WHERE user_id = ? AND receipt IS NULL AND expires_ms > ?",
            now, account.id(), now);
        jdbc.update("DELETE FROM verified_game_session WHERE user_id = ? AND expires_ms < ?", account.id(), now - 86_400_000);
        jdbc.update("""
            INSERT INTO verified_game_session
            (id, user_id, auth_version, game_slug, lease_holder, zone_id, started_ms, expires_ms, challenge, answers)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY())
            """, id.toString(), account.id(), account.authVersion(), game, input.lease() == null ? null : input.lease().toString(),
            zone.getId(), now, now + ROUND_MS, challenge.toString());
        var visible = json.createArrayNode();
        for (var question : challenge.path("questions")) {
            var item = json.createObjectNode();
            item.set("concept", question.path("concept"));
            item.set("prompt", question.path("prompt"));
            item.set("options", question.path("options"));
            visible.add(item);
        }
        return new Started(id, Instant.ofEpochMilli(now + ROUND_MS), visible, game.equals("sudoku") ? challenge.path("board") : null,
            challenge.path("dice").isArray() ? challenge.path("dice") : null);
    }

    @Transactional
    Object card(String email, UUID id, Card input) {
        var account = lockAccount(email);
        var session = round(account, id);
        if (!session.game().equals("memory-match")) throw invalid("This is not a memory round.");
        var cards = session.challenge().path("board");
        var answers = session.answers();
        int index = input.index(), position = input.position();
        long now = System.currentTimeMillis();
        validateActive(account, session, now);
        if (index < answers.size()) {
            if (answers.path(index).path("choice").asInt() != position) throw conflict("This card is already locked.");
            return new RevealedCard(cards.path(position).asInt());
        }
        if (index != answers.size()) throw conflict("Turn over the next card.");
        long previous = index == 0 ? session.started() : answers.path(index - 1).path("at").asLong();
        if (now - previous < STEP_MS) throw invalid("Wait before turning the next card.");
        var turns = answers.valueStream().map(entry -> entry.path("choice").asInt()).toList();
        var matched = matchedCards(cards, turns);
        if (matched.contains(position) || (index % 2 == 1 && turns.get(index - 1) == position)) {
            throw invalid("Choose a different unmatched card.");
        }
        answers.add(json.createObjectNode().put("choice", position).put("at", now));
        jdbc.update("UPDATE verified_game_session SET answers = ? WHERE id = ?", answers.toString(), id.toString());
        return new RevealedCard(cards.path(position).asInt());
    }

    @Transactional
    Object answer(String email, UUID id, Answer input) {
        var account = lockAccount(email);
        var session = round(account, id);
        long now = System.currentTimeMillis();
        validateActive(account, session, now);
        var answers = session.answers();
        int index = input.index();
        var state = replay(session);
        if (index < answers.size()) {
            var previous = answers.path(index);
            if (previous.path("choice").asInt() != input.choice() || previous.path("attack").asInt(-1) != attack(input)) {
                throw conflict("This answer is already locked.");
            }
            return feedback(question(session, replay(session, index)), input.choice());
        }
        if (index != answers.size() || state.done() || index >= 200) throw conflict("Answer the current question.");
        long preceding = index == 0 ? session.started() : answers.path(index - 1).path("at").asLong();
        if (now - preceding < STEP_MS) throw invalid("Wait for the current question before answering.");
        var selected = question(session, state);
        if (input.choice() >= selected.path("options").size()) throw invalid("Choose an available answer.");
        if (session.game().equals("doomscroll-dragon") && input.attack() == null) throw invalid("Choose an attack card.");
        answers.add(json.createObjectNode().put("choice", input.choice()).put("attack", attack(input)).put("at", now));
        jdbc.update("UPDATE verified_game_session SET answers = ? WHERE id = ?", answers.toString(), id.toString());
        return feedback(selected, input.choice());
    }

    @Transactional
    Object finish(String email, UUID id, Finish input) {
        var account = lockAccount(email);
        var session = round(account, id);
        if (!session.receipt().isNull()) return session.receipt();
        long now = System.currentTimeMillis();
        validateActive(account, session, now);
        if (now - session.started() < MIN_ROUND_MS) throw invalid("The round ended too quickly.");
        var result = evaluate(session, input.moves());
        var day = LocalDate.ofInstant(Instant.ofEpochMilli(now), session.zone());
        var name = GenZWorkspaceRules.GAMES.get(session.game());
        var games = account.workspace().path("games").isObject()
            ? (ObjectNode) account.workspace().path("games").deepCopy() : json.createObjectNode();
        var previous = games.path(name);
        int points = rewards.awardGame(account.id(), session.game(), day);
        var summary = json.createObjectNode().put("at", Instant.ofEpochMilli(now).toString()).put("day", day.toString())
            .put("score", result.score()).put("correct", result.correct()).put("answered", result.answered()).put("xp", points);
        summary.set("concepts", json.valueToTree(result.concepts()));
        summary.set("missed", json.valueToTree(result.missed()));
        var updated = json.createObjectNode().put("played", previous.path("played").asInt() + 1)
            .put("best", Math.max(previous.path("best").asInt(), result.score()));
        var days = new TreeSet<String>();
        previous.path("days").forEach(value -> { if (value.isString()) days.add(value.asString()); });
        days.add(day.toString());
        updated.set("days", json.valueToTree(days.stream().skip(Math.max(0, days.size() - 60)).toList()));
        updated.set("lastRound", summary);
        games.set(name, updated);
        jdbc.update("""
            INSERT INTO educational_game_round(user_id, game_name, played_at, played_day, score, correct_count, answered_count, verification_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, account.id(), name, LocalDateTime.ofInstant(Instant.ofEpochMilli(now), ZoneOffset.UTC), day,
            result.score(), result.correct(), result.answered(), id.toString());
        jdbc.update("""
            UPDATE user_account SET workspace = JSON_SET(COALESCE(workspace, JSON_OBJECT()), '$.games', CAST(? AS JSON))
            WHERE id = ?
            """, games.toString(), account.id());
        normalization.syncSection(account.id(), account.experience(), null, "games", games);
        rewards.reconcile(account.id());
        jdbc.update("UPDATE verified_game_session SET receipt = ?, challenge = JSON_OBJECT(), answers = JSON_ARRAY() WHERE id = ?",
            summary.toString(), id.toString());
        return summary;
    }

    private ObjectNode challenge(Start input) {
        boolean advanced = Boolean.TRUE.equals(input.advanced());
        var value = json.createObjectNode().put("advanced", advanced);
        var game = input.game();
        if (game.equals("sudoku")) {
            int shift = random.nextInt(4);
            var board = json.createArrayNode();
            for (int i = 0; i < GRID.length; i++) board.add(BLANKS.contains(i) ? 0 : (GRID[i] + shift - 1) % 4 + 1);
            value.set("board", board);
        } else if (game.equals("memory-match")) {
            var cards = new ArrayList<>(List.of(0, 0, 1, 1, 2, 2, 3, 3));
            Collections.shuffle(cards, random);
            value.set("board", json.valueToTree(cards));
        } else {
            JsonNode questions = catalog.path("basic").path(game);
            if (KNOWLEDGE.contains(game)) {
                String topic = input.topic() == null ? "General knowledge" : input.topic();
                String path = "Career concepts".equals(topic) && input.path() != null && CAREERS.contains(input.path()) ? input.path() : "";
                questions = catalog.path("banks").path(topic + "|" + path + "|" + advanced);
            }
            if (!questions.isArray() || questions.size() == 0) throw invalid("Choose a supported question category.");
            value.set("questions", questions);
            if (game.equals("snake-ladders")) {
                var dice = json.createArrayNode();
                for (int i = 0; i < 512; i++) dice.add(random.nextInt(6) + 1);
                value.set("dice", dice);
            }
        }
        return value;
    }

    private Result evaluate(Session session, List<Integer> moves) {
        if (session.game().equals("sudoku")) return new Result(sudoku(session.challenge().path("board"), moves), 0, 0, List.of(), List.of());
        if (moves != null && !moves.isEmpty()) throw invalid("Unexpected puzzle moves.");
        if (session.game().equals("memory-match")) {
            var turns = session.answers().valueStream().map(entry -> entry.path("choice").asInt()).toList();
            return new Result(memory(session.challenge().path("board"), turns), 0, 0, List.of(), List.of());
        }
        var replay = replay(session);
        if (!replay.done() || session.answers().isEmpty()) throw conflict("Finish the round before saving.");
        int n = session.answers().size();
        return new Result((int) Math.round(replay.correct() * 100.0 / n), replay.correct(), n,
            replay.concepts().stream().limit(20).toList(), replay.missed().stream().limit(20).toList());
    }

    static int sudoku(JsonNode board, List<Integer> moves) {
        if (moves == null || moves.size() != 16) throw invalid("Complete the Sudoku grid.");
        int[] seen = new int[12];
        for (int i = 0; i < moves.size(); i++) {
            int cell = moves.get(i), clue = board.path(i).asInt();
            if (cell < 1 || cell > 4 || (clue != 0 && clue != cell)) throw invalid("Keep all Sudoku clues and enter numbers 1 to 4.");
            int mask = 1 << cell;
            int row = i / 4, column = i % 4, box = row / 2 * 2 + column / 2;
            if (((seen[row] | seen[4 + column] | seen[8 + box]) & mask) != 0) throw invalid("The Sudoku grid has a conflict.");
            seen[row] |= mask;
            seen[4 + column] |= mask;
            seen[8 + box] |= mask;
        }
        return 100;
    }

    static int memory(JsonNode board, List<Integer> moves) {
        if (moves == null || moves.size() < 8 || moves.size() % 2 != 0) throw invalid("Match all eight cards.");
        if (matchedCards(board, moves).size() != 8) throw invalid("Match all eight cards.");
        return (int) Math.round(800.0 / moves.size());
    }

    private static Set<Integer> matchedCards(JsonNode board, List<Integer> moves) {
        var matched = new HashSet<Integer>();
        for (int i = 0; i + 1 < moves.size(); i += 2) {
            int first = moves.get(i), second = moves.get(i + 1);
            if (first < 0 || second < 0 || first >= 8 || second >= 8 || first == second
                    || matched.contains(first) || matched.contains(second)) throw invalid("This card turn is invalid.");
            if (board.path(first).asInt() == board.path(second).asInt()) {
                matched.add(first);
                matched.add(second);
            }
        }
        return matched;
    }

    private Replay replay(Session session) {
        return replay(session, session.answers().size());
    }

    private Replay replay(Session session, int count) {
        int size = session.challenge().path("questions").size();
        if (size == 0) throw invalid("This round has no questions.");
        boolean snake = session.game().equals("snake-ladders");
        boolean cloud = session.game().equals("cloud-jump");
        boolean dragon = session.game().equals("doomscroll-dragon");
        int step = 0, cell = 1, turn = 0, streak = 0, hits = 0, right = 0;
        var concepts = new LinkedHashSet<String>();
        var missed = new LinkedHashSet<String>();
        boolean done = false;
        for (int i = 0; i < count; i++) {
            var answer = session.answers().path(i);
            var question = session.challenge().path("questions").path(step % size);
            boolean correct = answer.path("choice").asInt() == question.path("correct").asInt();
            String concept = question.path("concept").asString();
            concepts.add(concept);
            if (correct) right++;
            else missed.add(concept);
            if (snake) {
                var dice = session.challenge().path("dice");
                do {
                    if (turn >= dice.size()) throw conflict("Start another board round.");
                    cell = Math.min(100, cell + dice.path(turn++).asInt());
                } while (cell < 100 && !LADDERS.containsKey(cell) && !SNAKES.containsKey(cell) && turn % 4 != 0);
                done = cell == 100;
                cell = (correct ? LADDERS : SNAKES).getOrDefault(cell, cell);
                step++;
            } else if (cloud) {
                if (correct) step++;
                done = step == size;
            } else if (dragon) {
                streak = correct ? streak + 1 : 0;
                int attack = answer.path("attack").asInt();
                if (correct) hits += streak % 3 == 0 ? 3 : (attack == 0 || attack == 4 ? 2 : 1);
                step++;
                done = hits >= (session.challenge().path("advanced").asBoolean() ? 7 : 4) || step == size + 2;
            } else {
                done = ++step == size;
            }
        }
        return new Replay(step % size, right, done, concepts, missed);
    }

    private JsonNode question(Session session, Replay progress) {
        return session.challenge().path("questions").path(progress.question());
    }

    private static Feedback feedback(JsonNode question, int choice) {
        int correct = question.path("correct").asInt();
        return new Feedback(choice == correct, correct, question.path("explanation").asString());
    }

    private static int attack(Answer input) {
        return input.attack() == null ? -1 : input.attack();
    }

    private AccountStore.Account lockAccount(String email) {
        var id = jdbc.queryForList("SELECT id FROM user_account WHERE email = ? AND is_active = 1 FOR UPDATE", Long.class, email);
        if (id.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to continue.");
        return accounts.find(email).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to continue."));
    }

    private Session round(AccountStore.Account account, UUID id) {
        return jdbc.query("""
            SELECT game_slug, lease_holder, zone_id, started_ms, expires_ms, challenge, answers, receipt
            FROM verified_game_session WHERE id = ? AND user_id = ? AND auth_version = ? FOR UPDATE
            """, (row, index) -> new Session(row.getString(1), row.getString(2), ZoneId.of(row.getString(3)),
                row.getLong(4), row.getLong(5), json.readTree(row.getString(6)),
                (tools.jackson.databind.node.ArrayNode) json.readTree(row.getString(7)),
                row.getString(8) == null ? json.nullNode() : json.readTree(row.getString(8))),
            id.toString(), account.id(), account.authVersion()).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "This game round is unavailable."));
    }

    private void validateActive(AccountStore.Account account, Session session, long now) {
        if (!session.receipt().isNull()) throw conflict("This game round is complete.");
        if (now < session.started() || now >= session.expires()) throw new ResponseStatusException(HttpStatus.GONE, "This game round expired.");
        if (isGenZ(account)) {
            var zone = arcade(account, session.lease() == null ? null : UUID.fromString(session.lease()), now);
            var day = LocalDate.ofInstant(Instant.ofEpochMilli(now), zone);
            if (!day.equals(LocalDate.ofInstant(Instant.ofEpochMilli(session.started()), zone))) throw forbidden();
        }
    }

    private ZoneId arcade(AccountStore.Account account, UUID lease, long now) {
        if (lease == null) throw forbidden();
        var grant = jdbc.query("""
            SELECT zone_id, play_day, used_ms, lease_holder, charged_at_ms, expires_at_ms
            FROM arcade_allowance WHERE email = ? FOR UPDATE
            """, (row, index) -> new Lease(ZoneId.of(row.getString(1)), row.getObject(2, LocalDate.class),
                row.getInt(3), row.getString(4), row.getLong(5), row.getLong(6)), account.email())
            .stream().findFirst().orElseThrow(GameRoundService::forbidden);
        now = Math.max(now, System.currentTimeMillis());
        var day = LocalDate.ofInstant(Instant.ofEpochMilli(now), grant.zone());
        long used = grant.used() + Math.max(0, Math.min(now, grant.expires()) - grant.charged());
        if (!day.equals(grant.day()) || !lease.toString().equals(grant.holder()) || now >= grant.expires()
                || used >= ArcadeAllowance.LIMIT || !ArcadeAllowance.unlocked(jdbc, account.email(),
                    account.workspace().path("timetable"), day, grant.zone())) throw forbidden();
        return grant.zone();
    }

    private static ZoneId zone(String id) {
        try { return ZoneId.of(id == null ? "UTC" : id); }
        catch (DateTimeException malformed) { throw invalid("Choose a valid timezone."); }
    }

    private static boolean isGenZ(AccountStore.Account account) { return "genZ".equals(account.experience()); }
    private static ResponseStatusException invalid(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
    private static ResponseStatusException conflict(String message) { return new ResponseStatusException(HttpStatus.CONFLICT, message); }
    private static ResponseStatusException forbidden() {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, "Complete Golden Study and start timed play in this tab.");
    }

    record Started(UUID id, Instant expiresAt, JsonNode questions, JsonNode board, JsonNode dice) {}
    record Feedback(boolean correct, int correctIndex, String explanation) {}
    record RevealedCard(int value) {}
    record Result(int score, int correct, int answered, List<String> concepts, List<String> missed) {}
    private record Replay(int question, int correct, boolean done, Set<String> concepts, Set<String> missed) {}
    private record Session(String game, String lease, ZoneId zone, long started, long expires, JsonNode challenge,
                           tools.jackson.databind.node.ArrayNode answers, JsonNode receipt) {}
    private record Lease(ZoneId zone, LocalDate day, int used, String holder, long charged, long expires) {}
}
