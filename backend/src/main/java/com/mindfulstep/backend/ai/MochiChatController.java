package com.mindfulstep.backend.ai;

import static com.mindfulstep.backend.ai.AiServiceException.Failure.RATE_LIMITED;

import com.mindfulstep.backend.account.AccountStore;
import com.mindfulstep.backend.activity.BrowserActivityService;
import com.mindfulstep.backend.activity.BrowserActivityDto;
import com.mindfulstep.backend.activity.ProgressAnalyticsService;
import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.UUID;
import java.time.ZoneId;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataAccessException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai/chat")
public class MochiChatController {
    private static final Pattern PROGRESS_QUESTION = Pattern.compile(
        "\\b(?:progress|improv\\w*|report|statistics|stats|score|screen[ -]?time|usage|browsing|detox|adherence|compared)\\b"
        + "|how (?:am i|did i|have i been) doing|how much (?:time|did i)", Pattern.CASE_INSENSITIVE);
    private final ObjectProvider<AccountStore> stores;
    private final AiServiceClient client;
    private final ObjectProvider<BrowserActivityService> browserActivity;
    private final ObjectProvider<ProgressAnalyticsService> analytics;
    private final MochiChatRateLimit rateLimit = new MochiChatRateLimit();
    private final Semaphore concurrent = new Semaphore(8);

    public MochiChatController(ObjectProvider<AccountStore> stores, AiServiceClient client,
            ObjectProvider<BrowserActivityService> browserActivity, ObjectProvider<ProgressAnalyticsService> analytics) {
        this.stores = stores;
        this.client = client;
        this.browserActivity = browserActivity;
        this.analytics = analytics;
    }

    @PostMapping
    ResponseEntity<?> chat(@Valid @RequestBody Input input, Principal principal) {
        var store = stores.getIfAvailable();
        if (store == null) return failure(HttpStatus.SERVICE_UNAVAILABLE, "ACCOUNT_SERVICE_UNAVAILABLE",
            "Account storage is unavailable.");
        if (!principal.getName().equals(input.accountEmail())) {
            return failure(HttpStatus.FORBIDDEN, "WORKSPACE_SESSION_MISMATCH", "The active account changed.");
        }
        var account = store.find(principal.getName()).orElse(null);
        if (account == null) return failure(HttpStatus.UNAUTHORIZED, "SIGN_IN_REQUIRED", "Sign in to continue.");
        if (!"genZ".equals(account.experience())) {
            return failure(HttpStatus.FORBIDDEN, "EXPERIENCE_REQUIRED", "Mochi chat is available in the Gen Z workspace.");
        }
        var payload = MochiChatContext.from(account, input.conversationId(), input.message());
        if (payload == null) {
            return failure(HttpStatus.NOT_FOUND, "MOCHI_CONVERSATION_NOT_FOUND", "This conversation is unavailable.");
        }
        if (!rateLimit.allow(account.email()) || !concurrent.tryAcquire()) throw new AiServiceException(RATE_LIMITED);
        try {
            if (!account.shareWithAi()) {
                payload = new MochiChatRequest(payload.message(), java.util.List.of(), null);
            } else if (Boolean.TRUE.equals(input.shareProgress()) && PROGRESS_QUESTION.matcher(payload.message()).find()) {
                payload = withProgress(account, payload);
            }
            return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.success("Mochi generated a reply", client.chat(payload)));
        } finally {
            concurrent.release();
        }
    }

    private MochiChatRequest withProgress(AccountStore.Account account, MochiChatRequest payload) {
        ZoneId zone = timezone(account);
        try {
            var source = analytics.getIfAvailable();
            if (source != null) {
                var progress = source.progressForMochi(account.email(), zone)
                    .map(MochiChatController::summary).orElse(null);
                return MochiChatContext.withAnalytics(payload, null, progress);
            }
            var usage = browserActivity.getIfAvailable();
            var recent = usage == null ? null : usage.sharedWeeklySummary(account.email(), zone)
                .filter(totals -> totals.activeMilliseconds() > 0)
                .map(MochiChatController::summary).orElse(null);
            return MochiChatContext.withAnalytics(payload, recent, null);
        } catch (DataAccessException unavailable) {
            return payload;
        }
    }

    private static MochiChatRequest.ProgressSummary summary(ProgressAnalyticsService.Summary value) {
        return new MochiChatRequest.ProgressSummary(value.focusMinutes(), value.learningMinutes(), value.completedTasks(),
            value.plannedTasks(), value.roadmapCompleted(), value.roadmapTotal(), value.focusScore(),
            value.recreationalMinutes(), value.recreationReductionPercent());
    }

    @ExceptionHandler(AiServiceException.class)
    ResponseEntity<ApiResponse<Void>> handle(AiServiceException exception) {
        var reason = exception.failure;
        return failure(reason.status, reason.code, reason.message);
    }

    private static ResponseEntity<ApiResponse<Void>> failure(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure(code, message, null));
    }

    private static MochiChatRequest.BrowserActivitySummary summary(BrowserActivityDto.Totals value) {
        return new MochiChatRequest.BrowserActivitySummary(value.activeMilliseconds() / 60_000,
            value.productiveMilliseconds() / 60_000, value.recreationalMilliseconds() / 60_000,
            value.educationalMilliseconds() / 60_000);
    }

    private static ZoneId timezone(AccountStore.Account account) {
        var workspace = account.workspace();
        String routine = workspace.path("routine").path("timeZone").asString("UTC");
        try { return ZoneId.of(workspace.path("timetable").path("settings").path("timeZone").asString(routine)); }
        catch (RuntimeException invalid) { return ZoneId.of("UTC"); }
    }

    record Input(UUID conversationId, @NotBlank @Size(max = 400) String message,
                 @NotBlank @Size(max = 254) String accountEmail, Boolean shareProgress) {
        @Override public String toString() { return "MochiChatInput[redacted]"; }
    }
}
