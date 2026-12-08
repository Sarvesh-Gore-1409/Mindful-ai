package com.mindfulstep.backend.ai;

enum AiServiceRequest {
    HEALTH("/api/v1/health"),
    INFO("/api/v1/info");

    final String path;

    AiServiceRequest(String path) {
        this.path = path;
    }
}
