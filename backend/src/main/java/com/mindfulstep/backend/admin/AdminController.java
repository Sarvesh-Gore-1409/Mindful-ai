package com.mindfulstep.backend.admin;

import com.mindfulstep.backend.common.dto.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/admin")
@Profile("(dev | prod) & !test & !bootstrap")
class AdminController {
    private final AdminService admin;

    AdminController(AdminService admin) {
        this.admin = admin;
    }

    @GetMapping("/overview")
    ResponseEntity<ApiResponse<AdminService.Overview>> overview(@RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page) {
        return response("Admin overview", admin.overview(page));
    }

    @PatchMapping("/users/{id}/status")
    ResponseEntity<ApiResponse<AdminService.Member>> status(Principal principal, @PathVariable @Min(1) long id,
            @Valid @RequestBody StatusChange change) {
        if (!principal.getName().equals(change.accountEmail())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The administrator session has changed.");
        }
        return response("Account status saved", admin.changeStatus(principal.getName(), id, change.active()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<ApiResponse<Void>> rejected(ResponseStatusException rejection) {
        return ResponseEntity.status(rejection.getStatusCode()).cacheControl(CacheControl.noStore())
            .body(ApiResponse.failure("ADMIN_REQUEST_REJECTED", rejection.getReason(), null));
    }

    private static <T> ResponseEntity<ApiResponse<T>> response(String message, T data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(message, data));
    }

    record StatusChange(@NotBlank @Size(max = 254) String accountEmail, @NotNull Boolean active) {}
}
