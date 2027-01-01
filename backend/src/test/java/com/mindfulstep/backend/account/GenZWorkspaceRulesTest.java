package com.mindfulstep.backend.account;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class GenZWorkspaceRulesTest {
    private final ObjectMapper json = new ObjectMapper();
    private final String settings = """
        {"wake":"18:00","sleep":"06:00","learning":20,"recreation":30,"commute":15,"preferred":"evening",
        "commitments":[{"label":"Work","start":"22:00","end":"02:00","days":[0]}]}
        """;
    private final String work = """
        {"label":"Work","start":"22:00","end":"02:00","kind":"commitment"}
        """;

    @Test
    void verifiesOvernightTimetablesAndRejectsOverlapsAndMissingCommitments() {
        assertThat(timetable(work)).isTrue();
        assertThat(timetable("")).isFalse();
        assertThat(timetable(work + """
            ,{"label":"Break","start":"01:00","end":"02:30","kind":"break"}
            """)).isFalse();
    }

    @Test
    void requiresAValidSavedGameForEachGameReward() {
        var game = json.readTree("""
            {"Logic Master":{"played":1,"best":100}}
            """);
        var progress = json.readTree("""
            {"events":{"game:logic-master":"game"}}
            """);
        assertThat(GenZWorkspaceRules.accepts("games", game, json.createObjectNode())).isTrue();
        assertThat(GenZWorkspaceRules.accepts("progress", progress, json.createObjectNode())).isFalse();
        assertThat(GenZWorkspaceRules.accepts("progress", progress, json.createObjectNode().set("games", game))).isTrue();
        assertThat(GenZWorkspaceRules.accepts("games", json.readTree("""
            {"Logic Master":{"played":1,"best":120}}
            """), json.createObjectNode())).isFalse();
    }

    @Test
    void onlyAcceptsBoundedMessagesWithKnownRolesAndActions() {
        assertThat(profileChat("[{\"role\":\"Mira\",\"content\":\"Review the plan\",\"actionId\":\"timetable\"}]")).isTrue();
        assertThat(profileChat("[{\"role\":\"External\",\"content\":\"Hello\"}]")).isFalse();
        assertThat(profileChat("[{\"role\":\"Mira\",\"content\":\"Hello\",\"actionId\":\"external\"}]")).isFalse();
    }

    private boolean profileChat(String messages) {
        var profile = json.readTree("""
            {"genZJourney":{"step":0,"started":true,"paused":false,"approved":false,"answers":{},"settings":%s,"chat":%s}}
            """.formatted(settings, messages));
        return GenZWorkspaceRules.accepts("profile", profile, json.createObjectNode());
    }

    private boolean timetable(String rows) {
        var table = json.readTree("""
            {"settings":%s,"week":[[%s],[],[],[],[],[],[]]}
            """.formatted(settings, rows));
        return GenZWorkspaceRules.accepts("timetable", table, json.createObjectNode());
    }
}
