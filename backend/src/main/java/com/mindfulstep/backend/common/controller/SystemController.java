package com.mindfulstep.backend.common.controller;

import com.mindfulstep.backend.common.dto.ApiResponse;
import com.mindfulstep.backend.common.service.DatabaseHealthService;
import com.mindfulstep.backend.common.service.DatabaseHealthService.DatabaseStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("dev & !prod")
@RequestMapping("/api/v1/system")
public class SystemController {
    private final DatabaseHealthService database;
    private final String applicationName;

    public SystemController(DatabaseHealthService database, @Value("${spring.application.name}") String applicationName) {
        this.database = database;
        this.applicationName = applicationName;
    }

    @GetMapping("/info")
    public ApiResponse<SystemInfo> info() {
        return ApiResponse.success("System information retrieved", new SystemInfo(applicationName, "v1", "AVAILABLE"));
    }

    @GetMapping("/readiness")
    public ResponseEntity<ApiResponse<Readiness>> readiness() {
        DatabaseStatus databaseStatus = database.check();
        boolean ready = databaseStatus == DatabaseStatus.UP;
        var result = new Readiness("UP", databaseStatus, ready ? "READY" : "NOT_READY");
        if (ready) {
            return ResponseEntity.ok(ApiResponse.success("Application is ready", result));
        }
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
            .body(ApiResponse.failure("DATABASE_UNAVAILABLE", "Application is temporarily unavailable", result));
    }

    public record SystemInfo(String applicationName, String apiVersion, String status) {}
    public record Readiness(String application, DatabaseStatus database, String status) {}
}
