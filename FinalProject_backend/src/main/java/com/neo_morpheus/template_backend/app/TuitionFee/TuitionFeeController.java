package com.neo_morpheus.template_backend.app.TuitionFee;

import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeCreateModal;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeUpdateModal;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "TuitionFee", description = "Tuition fee CRUD APIs")
@RestController
@RequestMapping("/api/tuition-fees")
public class TuitionFeeController {

    private final TuitionFeeService tuitionFeeService;

    public TuitionFeeController(TuitionFeeService tuitionFeeService) {
        this.tuitionFeeService = tuitionFeeService;
    }

    @RequirePermission("TUITION_FEE:CREATE")
    @Operation(summary = "Create tuition fee", description = "Create a new tuition fee setting")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TuitionFeeViewModal>> create(
        @Valid @RequestBody TuitionFeeCreateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(tuitionFeeService.create(request)));
    }

    @RequirePermission("TUITION_FEE:READ")
    @Operation(summary = "Get tuition fee", description = "Get tuition fee by id")
    @GetMapping(value = "/{tuitionFeeId}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TuitionFeeViewModal>> get(
        @PathVariable UUID tuitionFeeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(tuitionFeeService.get(tuitionFeeId)));
    }

    @RequirePermission("TUITION_FEE:READ")
    @Operation(summary = "List tuition fees", description = "List tuition fee settings with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<TuitionFeeViewModal>>> list(
        @RequestParam(required = false) UUID versionId,
        @RequestParam(required = false) UUID gradeId,
        @RequestParam(required = false) UUID teachingMethodId,
        @RequestParam(required = false) UUID teacherLevelId,
        @RequestParam(required = false) LocalDateTime createdAt,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(
            tuitionFeeService.list(versionId, gradeId, teachingMethodId, teacherLevelId, createdAt, pageable)
        ));
    }

    @RequirePermission("TUITION_FEE:READ")
    @Operation(summary = "Get tuition fee content", description = "Get tuition fee content matrix by teaching method and grade")
    @GetMapping(value = "/content", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Map<String, Object>>> getContent(
        @RequestParam("version_id") UUID versionId
    ) {
        return ResponseEntity.ok(ApiResponse.success(tuitionFeeService.getContent(versionId)));
    }

    @RequirePermission("TUITION_FEE:UPDATE")
    @Operation(summary = "Update tuition fee", description = "Update tuition fee by id. teacherLevelFees can update multiple teacher levels in the same version/grade/teaching method group.")
    @PutMapping(
        value = "/{tuitionFeeId}",
        consumes = MediaType.APPLICATION_JSON_VALUE,
        produces = MediaType.APPLICATION_JSON_VALUE
    )
    public ResponseEntity<ApiResponse<List<TuitionFeeViewModal>>> update(
        @PathVariable UUID tuitionFeeId,
        @Valid @RequestBody TuitionFeeUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            tuitionFeeService.update(tuitionFeeId, request)
        ));
    }

    @RequirePermission("TUITION_FEE:DELETE")
    @Operation(summary = "Delete tuition fee", description = "Delete tuition fee by id")
    @DeleteMapping(value = "/{tuitionFeeId}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(
        @PathVariable UUID tuitionFeeId
    ) {
        tuitionFeeService.delete(tuitionFeeId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
