package com.mindfulstep.backend.ai;

public final class AiServiceResponse {
    private AiServiceResponse() {}

    public record Status(String application, String service, String status, String version) {}

    public record Info(String serviceName, String version, String environment, String apiVersion, String status) {}
}
