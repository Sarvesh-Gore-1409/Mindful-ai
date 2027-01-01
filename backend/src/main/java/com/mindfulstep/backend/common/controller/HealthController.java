package com.mindfulstep.backend.common.controller;

import com.mindfulstep.backend.common.dto.ApiResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HealthController {

    private final String version;

    public HealthController(@Value("${app.version}") String version) {
        this.version = version;
    }

    @GetMapping("/health")
    public ApiResponse<Map<String, String>> health() {
        return ApiResponse.success(
            "MindfulStep AI backend is running",
            Map.of(
                "application", "MindfulStep AI",
                "service", "Backend",
                "status", "UP",
                "version", version
            )
        );
    }
}
