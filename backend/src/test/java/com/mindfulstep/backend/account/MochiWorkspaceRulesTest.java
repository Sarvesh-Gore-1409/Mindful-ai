package com.mindfulstep.backend.account;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class MochiWorkspaceRulesTest {
    private final ObjectMapper json = new ObjectMapper();
    private static final String HISTORY = """
        {"revision":1,"avatar":"sprout","threads":[{
            "id":"aa9ae3c0-dc2a-4e2a-849f-85d7e8a302d0","title":"First chat","messages":[{
                "id":"1cb9bd1b-8ba1-4058-894b-62227bc7f75b","role":"mochi","text":"Hello",
                "at":"2026-12-07T04:30:00.000Z","intent":"checkin","heart":true
            }]
        }]}
        """;

    @Test
    void validatesChatsAndBlocksUnrecognizedFieldsAndActions() {
        assertThat(MochiWorkspaceRules.accepts(json.readTree(HISTORY))).isTrue();
        assertThat(MochiWorkspaceRules.accepts(json.readTree(HISTORY.replace("\"revision\":1", "\"revision\":0")))).isFalse();
        assertThat(MochiWorkspaceRules.accepts(json.readTree(HISTORY.replace("checkin", "unsupported")))).isFalse();
        assertThat(MochiWorkspaceRules.accepts(json.readTree(HISTORY.replace("2026-12-07T04:30:00.000Z", "not a date")))).isFalse();
        assertThat(MochiWorkspaceRules.accepts(json.readTree(HISTORY.replace("\"heart\":true", "\"password\":\"test\"")))).isFalse();
        assertThat(MochiWorkspaceRules.accepts(json.readTree(HISTORY.replace("\"mochi\"", "\"user\"")))).isFalse();
    }

    @Test
    void validatesRoundCountsAndExperiencePoints() {
        String round = """
            {"at":"2026-12-07T04:30:00.000Z","day":"2026-12-07","score":75,"correct":3,"answered":4,
            "concepts":["Arrays","Iteration"],"xp":20}
            """;
        assertThat(MochiWorkspaceRules.gameRound(json.readTree(round))).isTrue();
        assertThat(MochiWorkspaceRules.gameRound(json.readTree(round.replace("\"correct\":3", "\"correct\":5")))).isFalse();
        assertThat(MochiWorkspaceRules.gameRound(json.readTree(round.replace("\"xp\":20", "\"xp\":200")))).isFalse();
    }
}
