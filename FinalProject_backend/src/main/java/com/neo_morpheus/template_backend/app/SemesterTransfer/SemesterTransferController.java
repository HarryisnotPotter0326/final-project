package com.neo_morpheus.template_backend.app.SemesterTransfer;

import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferDashboardViewModal;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferSettingsUpdateModal;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferTriggerViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "SemesterTransfer", description = "Semester transfer APIs")
@RestController
@DeptRequire
@RequestMapping("/api/semester-transfer")
public class SemesterTransferController {

    private final SemesterTransferService semesterTransferService;

    public SemesterTransferController(SemesterTransferService semesterTransferService) {
        this.semesterTransferService = semesterTransferService;
    }

    @RequirePermission("SEMESTER_TRANSFER:TRIGGER")
    @Operation(summary = "Get semester transfer dashboard")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SemesterTransferDashboardViewModal>> dashboard() {
        return ResponseEntity.ok(ApiResponse.success(semesterTransferService.getDashboard()));
    }

    @RequirePermission("SEMESTER_TRANSFER:TRIGGER")
    @Operation(summary = "Update semester transfer settings")
    @PutMapping(value = "/settings", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SemesterTransferDashboardViewModal>> updateSettings(
        @Valid @RequestBody SemesterTransferSettingsUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(semesterTransferService.updateSettings(request)));
    }

    @RequirePermission("SEMESTER_TRANSFER:TRIGGER")
    @Operation(summary = "Trigger semester transfer", description = "Manually trigger student grade transfer")
    @PostMapping(value = "/trigger", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SemesterTransferTriggerViewModal>> trigger() {
        return ResponseEntity.ok(ApiResponse.success(semesterTransferService.triggerManually()));
    }
}
