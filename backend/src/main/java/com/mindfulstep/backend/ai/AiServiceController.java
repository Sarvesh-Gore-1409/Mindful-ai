package com.mindfulstep.backend.ai;

import com.mindfulstep.backend.common.dto.ApiResponse;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("dev & !prod")
@RequestMapping("/api/v1/ai")
public class AiServiceController {
    private final AiServiceClient client;

    public AiServiceController(AiServiceClient client) {
        this.client = client;
    }

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<AiServiceResponse.Status>> status() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(ApiResponse.success("AI service is available", client.status()));
    }

    @GetMapping("/info")
    public ResponseEntity<ApiResponse<AiServiceResponse.Info>> info() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(ApiResponse.success("AI service information retrieved", client.info()));
    }

    @ExceptionHandler(AiServiceException.class)
    ResponseEntity<ApiResponse<Void>> handle(AiServiceException exception) {
        var failure = exception.failure;
        return ResponseEntity.status(failure.status).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure(failure.code, failure.message, null));
    }
}
