package com.neo_morpheus.template_backend.app.Grade;

import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeCreateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeUpdateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.SelectionView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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

@Tag(name = "Grade", description = "Grade CRUD APIs")
@RestController
@RequestMapping("/api/grades")
public class GradeController {

    private final GradeService gradeService;

    public GradeController(GradeService gradeService) {
        this.gradeService = gradeService;
    }

    @RequirePermission("GRADE:CREATE")
    @Operation(summary = "Create grade", description = "Create a new grade")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<GradeViewModal>> create(@Valid @RequestBody GradeCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(gradeService.create(request)));
    }

    @RequirePermission("GRADE:READ")
    @Operation(summary = "Get grade", description = "Get grade by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<GradeViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(gradeService.get(id)));
    }

    @RequirePermission("GRADE:READ")
    @Operation(summary = "List grades", description = "List grades with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<GradeViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) String comment,
        @RequestParam(required = false) LocalDateTime createdAt,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(gradeService.list(name, comment, createdAt, pageable)));
    }

    @RequirePermission("GRADE:READ")
    @Operation(summary = "List grade selections", description = "List grade selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(gradeService.listSelections()));
    }

    @RequirePermission("GRADE:UPDATE")
    @Operation(summary = "Update grade", description = "Update grade by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<GradeViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody GradeUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(gradeService.update(id, request)));
    }

    @RequirePermission("GRADE:DELETE")
    @Operation(summary = "Delete grade", description = "Delete grade by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        gradeService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
