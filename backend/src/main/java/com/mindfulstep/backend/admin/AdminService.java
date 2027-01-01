package com.mindfulstep.backend.admin;

import com.mindfulstep.backend.common.service.DatabaseHealthService;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("(dev | prod) & !test & !bootstrap")
class AdminService {
    private static final int PAGE_SIZE = 20;
    private final JdbcTemplate jdbc;
    private final DatabaseHealthService database;
    private final AdminServiceHealth health;

    AdminService(JdbcTemplate jdbc, DatabaseHealthService database, AdminServiceHealth health) {
        this.jdbc = jdbc;
        this.database = database;
        this.health = health;
    }

    Overview overview(int page) {
        String aiStatus = health.aiStatus();
        var databaseStatus = database.check();
        if (databaseStatus != DatabaseHealthService.DatabaseStatus.UP) {
            return new Overview(null, null, List.of(), page, PAGE_SIZE, new Services("UP", databaseStatus.name(), aiStatus));
        }
        try {
            List<Cohort> cohorts = jdbc.query("""
                SELECT experience, COUNT(*) AS total, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS enabled
                FROM user_account GROUP BY experience ORDER BY experience
                """, (rs, row) -> new Cohort(rs.getString("experience"), rs.getLong("total"), rs.getLong("enabled")));
            long total = cohorts.stream().mapToLong(Cohort::registered).sum();
            long enabled = cohorts.stream().mapToLong(Cohort::active).sum();
            var counts = new Accounts(total, enabled, total - enabled, cohorts);
            List<Member> members = jdbc.query("""
                SELECT id, preferred_name, experience, is_active, account_role FROM user_account
                ORDER BY id DESC LIMIT ? OFFSET ?
                """, (rs, row) -> new Member(Long.toString(rs.getLong("id")), rs.getString("preferred_name"),
                    rs.getString("experience"), rs.getBoolean("is_active"), rs.getString("account_role")),
                PAGE_SIZE, (long) page * PAGE_SIZE);
            LocalDate from = LocalDate.now(ZoneOffset.UTC).minusDays(29);
            LocalDate until = from.plusDays(30);
            var usage = jdbc.queryForObject("""
                SELECT
                    (SELECT COALESCE(SUM(active_milliseconds), 0) FROM browser_activity
                        WHERE source = 'extension' AND ended_at >= ? AND ended_at < ?) AS browser_ms,
                    (SELECT COUNT(*) FROM focus_session
                        WHERE verified = 1 AND status = 'completed' AND session_date >= ? AND session_date < ?) AS focus_sessions,
                    (SELECT COUNT(*) FROM educational_game_round WHERE played_day >= ? AND played_day < ?) AS game_rounds
                """, (rs, row) -> new Usage(from, until.minusDays(1), rs.getLong("browser_ms"),
                    rs.getLong("focus_sessions"), rs.getLong("game_rounds")),
                from.atStartOfDay(), until.atStartOfDay(), from, until, from, until);
            return new Overview(counts, usage, members, page, PAGE_SIZE, new Services("UP", "UP", aiStatus));
        } catch (DataAccessException unavailable) {
            return new Overview(null, null, List.of(), page, PAGE_SIZE, new Services("UP", "DOWN", aiStatus));
        }
    }

    @Transactional
    Member changeStatus(String actorEmail, long targetId, boolean active) {
        long actorId = jdbc.query("""
                SELECT id FROM user_account WHERE email = ? AND account_role = 'ADMIN' AND is_active = 1 FOR SHARE
                """, (rs, row) -> rs.getLong(1), actorEmail).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator access is required."));
        if (actorId == targetId) throw protectedAccount();
        var member = jdbc.query("""
                SELECT id, preferred_name, experience, is_active, account_role FROM user_account
                WHERE id = ?
                """, (rs, row) -> new Member(Long.toString(rs.getLong("id")), rs.getString("preferred_name"),
                    rs.getString("experience"), rs.getBoolean("is_active"), rs.getString("account_role")), targetId)
            .stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "That account no longer exists."));
        if (!"USER".equals(member.role())) throw protectedAccount();
        int changed = jdbc.update("""
            UPDATE user_account SET is_active = ?, auth_version = auth_version + 1
            WHERE id = ? AND account_role = 'USER' AND is_active <> ?
            """, active, targetId, active);
        if (changed == 1) {
            jdbc.update("""
                INSERT INTO admin_action_audit (actor_user_id, target_user_id, action, recorded_at)
                VALUES (?, ?, ?, UTC_TIMESTAMP(6))
                """, actorId, targetId, active ? "ACTIVATE" : "DEACTIVATE");
        }
        var refreshed = jdbc.query("SELECT is_active, account_role FROM user_account WHERE id = ? FOR SHARE",
                (rs, row) -> new Member(member.id(), member.name(), member.experience(), rs.getBoolean("is_active"),
                    rs.getString("account_role")), targetId).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "That account no longer exists."));
        if (!"USER".equals(refreshed.role())) throw protectedAccount();
        return refreshed;
    }

    private static ResponseStatusException protectedAccount() {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator accounts cannot be changed here.");
    }

    record Overview(Accounts accounts, Usage usage, List<Member> members, int page, int pageSize, Services services) {}
    record Accounts(long registered, long active, long inactive, List<Cohort> cohorts) {}
    record Cohort(String experience, long registered, long active) {}
    record Member(String id, String name, String experience, boolean active, String role) {}
    record Usage(LocalDate from, LocalDate through, long reportedBrowserMs, long verifiedFocusSessions, long gameRounds) {}
    record Services(String backend, String database, String ai) {}
}
