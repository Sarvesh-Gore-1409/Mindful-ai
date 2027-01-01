package com.mindfulstep.backend.admin;

import com.mindfulstep.backend.ai.AiServiceClient;
import com.mindfulstep.backend.ai.AiServiceException;
import jakarta.annotation.PreDestroy;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("(dev | prod) & !test & !bootstrap")
class AdminServiceHealth {
    private static final Duration REFRESH = Duration.ofSeconds(30);
    private final AiServiceClient ai;
    private final ExecutorService executor = Executors.newSingleThreadExecutor(task -> {
        Thread thread = new Thread(task, "admin-ai-health");
        thread.setDaemon(true);
        return thread;
    });
    private CompletableFuture<Probe> current;

    AdminServiceHealth(AiServiceClient ai) {
        this.ai = ai;
    }

    String aiStatus() {
        try {
            return currentProbe().get(1, TimeUnit.SECONDS).status();
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return "UNKNOWN";
        } catch (TimeoutException unavailable) {
            return "UNKNOWN";
        } catch (ExecutionException unavailable) {
            return "DOWN";
        }
    }

    private synchronized CompletableFuture<Probe> currentProbe() {
        if (current == null || (current.isDone() && (current.isCompletedExceptionally()
                || current.join().checkedAt().plus(REFRESH).isBefore(Instant.now())))) {
            current = CompletableFuture.supplyAsync(this::probe, executor);
        }
        return current;
    }

    private Probe probe() {
        String status;
        try {
            status = "UP".equals(ai.status().status()) ? "UP" : "DOWN";
        } catch (AiServiceException unavailable) {
            status = "DOWN";
        }
        return new Probe(status, Instant.now());
    }

    @PreDestroy
    void stop() {
        executor.shutdownNow();
    }

    private record Probe(String status, Instant checkedAt) {}
}
