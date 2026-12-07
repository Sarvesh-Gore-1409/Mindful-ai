package com.mindfulstep.backend.account;

import java.util.Optional;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Repository
@Profile("(dev | prod) & !test & !bootstrap")
class JdbcAccountStore implements AccountStore {

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    JdbcAccountStore(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @Override
    public boolean available() {
        try {
            jdbc.execute("SELECT id FROM user_account LIMIT 1");
            return true;
        } catch (DataAccessException ex) {
            return false;
        }
    }

    @Override
    public Optional<Account> find(String email) {
        return jdbc.query("""
                SELECT email, preferred_name, password_hash, experience, workspace, auth_version
                FROM user_account WHERE email = ?
                """, (row, index) -> {
                    String workspace = row.getString("workspace");
                    return new Account(row.getString("email"), row.getString("preferred_name"),
                        row.getString("password_hash"), row.getString("experience"),
                        workspace == null ? json.createObjectNode() : json.readTree(workspace), row.getLong("auth_version"));
                }, email).stream().findFirst();
    }

    @Override
    public long authVersion(String email) {
        return jdbc.query("SELECT auth_version FROM user_account WHERE email = ?",
            (row, index) -> row.getLong("auth_version"), email).stream().findFirst().orElse(-1L);
    }

    @Override
    public Account create(String email, String name, String hash, String experience) {
        jdbc.update("""
                INSERT INTO user_account(email, preferred_name, password_hash, experience)
                VALUES (?, ?, ?, ?)
                """, email, name, hash, experience);
        return new Account(email, name, hash, experience, json.createObjectNode(), 0);
    }

    @Override
    public void save(String email, String section, JsonNode value) {
        jdbc.update("""
                UPDATE user_account
                SET workspace = JSON_SET(COALESCE(workspace, JSON_OBJECT()), ?, CAST(? AS JSON))
                WHERE email = ?
                """, "$." + section, value.toString(), email);
    }
}
