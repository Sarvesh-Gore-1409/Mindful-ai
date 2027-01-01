package com.mindfulstep.backend.activity;

import static com.mindfulstep.backend.activity.BrowserActivityDto.*;

import com.mindfulstep.backend.common.dto.ApiResponse;
import com.mindfulstep.backend.extension.ExtensionCredentials;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/activity")
@Profile("(dev | prod) & !test & !bootstrap")
class BrowserActivityController {
    private static final String SECRET = "[A-Za-z0-9_-]{43}";
    private final BrowserActivityService activity;
    private final BrowserActivityJdbcRepository repository;
    private final ExtensionCredentials credentials;

    BrowserActivityController(BrowserActivityService activity, BrowserActivityJdbcRepository repository,
            ExtensionCredentials credentials) {
        this.activity = activity;
        this.repository = repository;
        this.credentials = credentials;
    }

    @PostMapping("/sync")
    ResponseEntity<?> sync(@RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody BrowserActivityService.SyncRequest request) {
        long owner = extensionOwner(authorization);
        return success(activity.synchronize(owner, request == null ? null : request.events()));
    }

    @PatchMapping("/consent")
    ResponseEntity<?> consent(@RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody BrowserActivityService.PreferencesRequest request) {
        long owner = extensionOwner(authorization);
        return success(preferences(activity.preferences(owner, request.consentGranted(), request.trackingPaused(),
            request.excludedDomains(), null, request.revision())));
    }

    @GetMapping("/consent")
    ResponseEntity<?> consentStatus(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return success(preferences(repository.consent(extensionOwner(authorization), false)
            .orElseThrow(ExtensionCredentials::unauthorized)));
    }

    @GetMapping("/daily")
    ResponseEntity<?> daily(@RequestParam(required = false) String date,
            @RequestParam(defaultValue = "UTC") String timezone, Principal principal) {
        ZoneId zone = zone(timezone);
        LocalDate day = date(date, zone);
        return success(usage(activity.today(owner(principal), day, zone), timezone, day, day.plusDays(1)));
    }

    @GetMapping("/weekly")
    ResponseEntity<?> weekly(@RequestParam(required = false) String startDate,
            @RequestParam(defaultValue = "UTC") String timezone, Principal principal) {
        ZoneId zone = zone(timezone);
        LocalDate first = startDate == null ? LocalDate.now(zone).minusDays(6) : date(startDate, zone);
        var report = activity.week(owner(principal), first, zone);
        return success(usage(report, timezone, first, first.plusWeeks(1)));
    }

    @GetMapping("/monthly")
    ResponseEntity<?> monthly(@RequestParam(required = false) String month,
            @RequestParam(defaultValue = "UTC") String timezone, Principal principal) {
        ZoneId zone = zone(timezone);
        YearMonth value;
        try { value = month == null ? YearMonth.now(zone) : YearMonth.parse(month); }
        catch (DateTimeParseException invalid) { throw badRange(); }
        LocalDate first = value.atDay(1);
        return success(usage(activity.month(owner(principal), value, zone), timezone, first, first.plusMonths(1)));
    }

    @GetMapping("/top-websites")
    ResponseEntity<?> topWebsites(@RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(defaultValue = "UTC") String timezone, Principal principal) {
        ZoneId zone = zone(timezone);
        LocalDate end = endDate == null ? LocalDate.now(zone).plusDays(1) : date(endDate, zone).plusDays(1);
        LocalDate start = startDate == null ? end.minusDays(7) : date(startDate, zone);
        var report = activity.report(owner(principal), start, end, zone, Period.monthly);
        return success(report.websites());
    }

    @PatchMapping("/categories")
    ResponseEntity<?> categories(@Valid @RequestBody BrowserActivityService.CategoryRequest request, Principal principal) {
        activity.categories(owner(principal), request == null ? null : request.categories());
        return success(null);
    }

    @PatchMapping("/extension-categories")
    ResponseEntity<?> extensionCategories(@RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody BrowserActivityService.CategoryRequest request) {
        activity.replaceCategories(extensionOwner(authorization), request == null ? null : request.categories());
        return success(null);
    }

    @DeleteMapping("/history")
    ResponseEntity<?> deleteHistory(Principal principal) {
        return success(new Deleted(activity.delete(owner(principal))));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> failure(ResponseStatusException error) {
        String code = error.getStatusCode().value() == 401 ? "EXTENSION_UNAUTHORIZED"
            : error.getStatusCode().value() == 403 ? "ACTIVITY_CONSENT_REQUIRED" : "INVALID_ACTIVITY_REQUEST";
        return ResponseEntity.status(error.getStatusCode()).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure(code, error.getReason(), null));
    }

    private long extensionOwner(String authorization) {
        if (authorization == null || !authorization.matches("Bearer " + SECRET)) throw ExtensionCredentials.unauthorized();
        return credentials.ownerId(authorization.substring(7)).orElseThrow(ExtensionCredentials::unauthorized);
    }

    private long owner(Principal principal) {
        if (principal == null) throw ExtensionCredentials.unauthorized();
        return repository.account(principal.getName(), false).orElseThrow(ExtensionCredentials::unauthorized);
    }

    private static ZoneId zone(String value) {
        try { return ZoneId.of(value); }
        catch (RuntimeException invalid) { throw badRange(); }
    }

    private static LocalDate date(String value, ZoneId zone) {
        if (value == null) return LocalDate.now(zone);
        try { return LocalDate.parse(value); }
        catch (DateTimeParseException invalid) { throw badRange(); }
    }

    private static ResponseStatusException badRange() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid date and timezone.");
    }

    private static Usage usage(ActivityAggregationService.Report report, String zone, LocalDate start, LocalDate end) {
        return new Usage(zone, start, end, report.totals(), report.buckets());
    }

    private static ResponseEntity<?> success(Object data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success("Browser activity", data));
    }

    record Deleted(int deletedEntries) {}
    private static ConsentStatus preferences(BrowserActivityJdbcRepository.Consent consent) {
        return new ConsentStatus(consent.granted(), consent.paused(), consent.domains(), consent.revision(),
            consent.since(), consent.deletedThrough());
    }

    record ConsentStatus(boolean consentGranted, boolean trackingPaused, List<String> excludedDomains,
                         long revision, Instant allowedSince, Instant deletedThrough) {}
}
