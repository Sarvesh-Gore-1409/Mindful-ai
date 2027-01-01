package com.mindfulstep.backend.activity;

import com.mindfulstep.backend.common.dto.ApiResponse;
import java.security.Principal;
import java.time.Instant;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("(dev | prod) & !test & !bootstrap")
class ProgressAnalyticsController {
    private final ProgressAnalyticsService progress;

    ProgressAnalyticsController(ProgressAnalyticsService progress) {
        this.progress = progress;
    }

    @GetMapping("/api/v1/analytics")
    ResponseEntity<ApiResponse<ProgressAnalyticsService.View>> report(Principal principal,
            @RequestParam(defaultValue = "weekly") BrowserActivityDto.Period period,
            @RequestParam(defaultValue = "UTC") String timezone) {
        var view = progress.report(principal.getName(), period, DetoxService.zone(timezone), Instant.now());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Progress analytics", view));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<ApiResponse<Void>> invalidReport(ResponseStatusException failure) {
        return ResponseEntity.status(failure.getStatusCode()).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure("ANALYTICS_REQUEST_FAILED", failure.getReason(), null));
    }
}
