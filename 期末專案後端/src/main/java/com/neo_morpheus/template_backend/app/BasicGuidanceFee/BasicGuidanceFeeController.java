package com.neo_morpheus.template_backend.app.BasicGuidanceFee;

import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeCreateModal;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeUpdateModal;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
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

@Tag(name = "Basic Guidance Fee", description = "Basic guidance fee CRUD APIs")
@RestController
@RequestMapping("/api/basic-guidance-fees")
public class BasicGuidanceFeeController {

    private final BasicGuidanceFeeService basicGuidanceFeeService;

    public BasicGuidanceFeeController(BasicGuidanceFeeService basicGuidanceFeeService) {
        this.basicGuidanceFeeService = basicGuidanceFeeService;
    }

    @RequirePermission("BASIC_GUIDANCE_FEE:CREATE")
    @Operation(summary = "Create basic guidance fee", description = "Create a new basic guidance fee")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BasicGuidanceFeeViewModal>> create(
        @Valid @RequestBody BasicGuidanceFeeCreateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(basicGuidanceFeeService.create(request)));
    }

    @RequirePermission("BASIC_GUIDANCE_FEE:READ")
    @Operation(summary = "Get basic guidance fee", description = "Get basic guidance fee by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BasicGuidanceFeeViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(basicGuidanceFeeService.get(id)));
    }

    @RequirePermission("BASIC_GUIDANCE_FEE:READ")
    @Operation(summary = "List basic guidance fees", description = "List basic guidance fees with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<BasicGuidanceFeeViewModal>>> list(
        @RequestParam(required = false) String formal,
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
            basicGuidanceFeeService.list(formal, teacherLevelId, createdAt, pageable)
        ));
    }

    @RequirePermission("BASIC_GUIDANCE_FEE:READ")
    @Operation(summary = "Get fee", description = "Get fee by formal, teacher level and grades")
    @GetMapping(value = "/fee", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BigDecimal>> getFee(
        @RequestParam String formal,
        @RequestParam UUID teacherLevelId,
        @RequestParam(required = false) List<UUID> gradeIds
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            basicGuidanceFeeService.getFee(formal, teacherLevelId, gradeIds).orElse(null)
        ));
    }

    @RequirePermission("BASIC_GUIDANCE_FEE:UPDATE")
    @Operation(summary = "Update basic guidance fee", description = "Update basic guidance fee by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BasicGuidanceFeeViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody BasicGuidanceFeeUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(basicGuidanceFeeService.update(id, request)));
    }

    @RequirePermission("BASIC_GUIDANCE_FEE:DELETE")
    @Operation(summary = "Delete basic guidance fee", description = "Delete basic guidance fee by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        basicGuidanceFeeService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
