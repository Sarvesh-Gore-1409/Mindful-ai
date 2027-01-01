package com.mindfulstep.backend.account;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class RoutineWorkspaceRulesTest {
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void validatesResumableAnswersAndRejectsInvalidTimeOrDays() {
        String saved = """
            {"cursor":"career","done":["wake","coaching","sessions"],"timeZone":"Asia/Kolkata",
             "answers":{"wake":"06:30","coaching":"selected days","sessions":[
               {"label":"CCG coaching","start":"17:00","end":"19:00","days":[0,2],"travel":0}
             ]}}
            """;
        assertThat(RoutineWorkspaceRules.accepts(json.readTree(saved))).isTrue();
        assertThat(RoutineWorkspaceRules.accepts(json.readTree(saved.replace("19:00", "27:00")))).isFalse();
        assertThat(RoutineWorkspaceRules.accepts(json.readTree(saved.replace("[0,2]", "[0,7]")))).isFalse();
        assertThat(RoutineWorkspaceRules.accepts(json.readTree(saved.replace("career", "unauthorized")))).isFalse();
    }
}
