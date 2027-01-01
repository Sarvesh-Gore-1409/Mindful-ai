package com.mindfulstep.backend.career;

import static com.mindfulstep.backend.career.CareerModels.State;

import java.util.function.UnaryOperator;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Repository
@Profile("(dev | prod) & !test & !bootstrap")
class CareerGuidanceStore {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    CareerGuidanceStore(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    State read(String account) {
        return jdbc.query("""
            SELECT guidance_state FROM career_guidance
            JOIN user_account ON user_account.id = career_guidance.user_id
            WHERE user_account.email = ?
            """, (row, index) -> json.readValue(row.getString(1), State.class), account)
            .stream().findFirst().orElseGet(State::empty);
    }

    @Transactional
    State update(String account, UnaryOperator<State> change) {
        long userId = jdbc.queryForObject("SELECT id FROM user_account WHERE email = ? FOR UPDATE", Long.class, account);
        State current = jdbc.query("""
            SELECT guidance_state FROM career_guidance WHERE user_id = ? FOR UPDATE
            """, (row, index) -> json.readValue(row.getString(1), State.class), userId)
            .stream().findFirst().orElseGet(State::empty);
        State next = change.apply(current);
        jdbc.update("""
            INSERT INTO career_guidance (user_id, guidance_state) VALUES (?, CAST(? AS JSON)) AS updated
            ON DUPLICATE KEY UPDATE guidance_state = updated.guidance_state
            """, userId, json.writeValueAsString(next));
        return next;
    }
}
