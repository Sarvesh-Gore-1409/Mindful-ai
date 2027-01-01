package com.mindfulstep.backend.ai;

enum AiServiceRequest {
    HEALTH("/api/v1/health"),
    INFO("/api/v1/info"),
    CHAT("/api/v1/chat/generate"),
    CAREER("/api/v1/career/personalize"),
    TIMETABLE("/api/v1/timetable/suggest"),
    DETOX("/api/v1/detox/suggest");

    final String path;

    AiServiceRequest(String path) {
        this.path = path;
    }
}
