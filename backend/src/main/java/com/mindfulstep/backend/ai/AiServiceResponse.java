package com.mindfulstep.backend.ai;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AiServiceResponse {
    private AiServiceResponse() {}

    public record Status(String application, String service, String status, String version) {}

    public record Chat(UUID id, String text, String intent, List<String> actions, String pose, Instant at, Usage usage) {}

    public record Usage(int inputTokens, int outputTokens, int totalTokens) {}

    public record Info(String serviceName, String version, String environment, String apiVersion, String status) {}
}
