package com.mindfulstep.backend.timetable;

import static com.mindfulstep.backend.timetable.TimetableModels.*;

import com.mindfulstep.backend.common.dto.ApiResponse;
import com.mindfulstep.backend.timetable.TimetableScheduler.ScheduleConflictException;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/timetable")
public class TimetableController {

    private final TimetableService timetables;

    public TimetableController(TimetableService timetables) {
        this.timetables = timetables;
    }

    @GetMapping
    public ResponseEntity<?> current(Principal principal) {
        try {
            return ResponseEntity.ok(ApiResponse.success("Timetable loaded", timetables.current(principal.getName())));
        } catch (ResponseStatusException ex) {
            return responseError(ex);
        }
    }

    @PostMapping("/generate")
    public ResponseEntity<?> generate(@Valid @RequestBody GenerateRequest request, Principal principal) {
        ResponseEntity<?> mismatch = checkAccount(principal, request.accountEmail());
        if (mismatch != null) return mismatch;
        try {
            return ResponseEntity.ok(
                ApiResponse.success("Personalized timetable draft ready for review",
                    timetables.generateDraft(principal.getName(), request))
            );
        } catch (ScheduleConflictException conflict) {
            return failure(HttpStatus.BAD_REQUEST, "TIMETABLE_CONFLICT", conflict.getMessage());
        } catch (ResponseStatusException ex) {
            return responseError(ex);
        }
    }

    @PostMapping("/regenerate")
    public ResponseEntity<?> regenerate(@Valid @RequestBody RegenerateRequest request, Principal principal) {
        ResponseEntity<?> mismatch = checkAccount(principal, request.accountEmail());
        if (mismatch != null) return mismatch;
        try {
            return ResponseEntity.ok(
                ApiResponse.success("Updated timetable draft ready for confirmation",
                    timetables.regenerateDraft(principal.getName(), request))
            );
        } catch (ScheduleConflictException conflict) {
            return failure(HttpStatus.BAD_REQUEST, "TIMETABLE_CONFLICT", conflict.getMessage());
        } catch (ResponseStatusException ex) {
            return responseError(ex);
        }
    }

    @PutMapping
    public ResponseEntity<?> save(@Valid @RequestBody SaveRequest request, Principal principal) {
        ResponseEntity<?> mismatch = checkAccount(principal, request.accountEmail());
        if (mismatch != null) return mismatch;
        try {
            return ResponseEntity.ok(
                ApiResponse.success("Approved timetable saved", timetables.approveAndSave(principal.getName(), request))
            );
        } catch (ScheduleConflictException conflict) {
            return failure(HttpStatus.BAD_REQUEST, "TIMETABLE_CONFLICT", conflict.getMessage());
        } catch (ResponseStatusException ex) {
            return responseError(ex);
        }
    }

    @PatchMapping("/activities/{id}/status")
    public ResponseEntity<?> updateStatus(
        @PathVariable String id,
        @Valid @RequestBody StatusUpdateRequest request,
        Principal principal
    ) {
        ResponseEntity<?> mismatch = checkAccount(principal, request.accountEmail());
        if (mismatch != null) return mismatch;
        try {
            return ResponseEntity.ok(
                ApiResponse.success("Activity status updated",
                    timetables.updateActivityStatus(principal.getName(), id, request))
            );
        } catch (ResponseStatusException ex) {
            return responseError(ex);
        }
    }

    private ResponseEntity<?> checkAccount(Principal principal, String suppliedEmail) {
        String normalized = suppliedEmail == null ? "" : suppliedEmail.strip().toLowerCase(Locale.ROOT);
        if (!principal.getName().equals(normalized)) {
            return failure(HttpStatus.FORBIDDEN, "WORKSPACE_SESSION_MISMATCH",
                "The active account changed. Sign in again before saving.");
        }
        return null;
    }

    private ResponseEntity<?> responseError(ResponseStatusException ex) {
        HttpStatus status = HttpStatus.resolve(ex.getStatusCode().value());
        if (status == null) status = HttpStatus.BAD_REQUEST;
        String code = switch (status) {
            case UNAUTHORIZED -> "SIGN_IN_REQUIRED";
            case NOT_FOUND -> "TIMETABLE_ACTIVITY_NOT_FOUND";
            case FORBIDDEN -> "WORKSPACE_SESSION_MISMATCH";
            case SERVICE_UNAVAILABLE -> "SERVICE_UNAVAILABLE";
            default -> "INVALID_TIMETABLE";
        };
        return failure(status, code, ex.getReason() != null ? ex.getReason() : "Timetable request failed.");
    }

    private static ResponseEntity<?> failure(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).body(ApiResponse.failure(code, message, null));
    }
}
