package com.neo_morpheus.template_backend.app.Subject;

import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectCreateModal;
import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectUpdateModal;
import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectViewModal;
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

@Tag(name = "Subject", description = "Subject CRUD APIs")
@RestController
@RequestMapping("/api/subjects")
public class SubjectController {

    private final SubjectService subjectService;

    public SubjectController(SubjectService subjectService) {
        this.subjectService = subjectService;
    }

    @RequirePermission("SUBJECT:CREATE")
    @Operation(summary = "Create subject", description = "Create a new subject")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SubjectViewModal>> create(@Valid @RequestBody SubjectCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(subjectService.create(request)));
    }

    @RequirePermission("SUBJECT:READ")
    @Operation(summary = "Get subject", description = "Get subject by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SubjectViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(subjectService.get(id)));
    }

    @RequirePermission("SUBJECT:READ")
    @Operation(summary = "List subjects", description = "List subjects with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<SubjectViewModal>>> list(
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
        return ResponseEntity.ok(ApiResponse.success(subjectService.list(name, comment, createdAt, pageable)));
    }

    @RequirePermission("SUBJECT:READ")
    @Operation(summary = "List subject selections", description = "List subject selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(subjectService.listSelections()));
    }

    @RequirePermission("SUBJECT:UPDATE")
    @Operation(summary = "Update subject", description = "Update subject by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SubjectViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody SubjectUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(subjectService.update(id, request)));
    }

    @RequirePermission("SUBJECT:DELETE")
    @Operation(summary = "Delete subject", description = "Delete subject by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        subjectService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
