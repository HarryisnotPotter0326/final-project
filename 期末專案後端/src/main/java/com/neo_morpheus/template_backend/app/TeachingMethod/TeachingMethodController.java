package com.neo_morpheus.template_backend.app.TeachingMethod;

import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodCreateModal;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodUpdateModal;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodViewModal;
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

@Tag(name = "TeachingMethod", description = "TeachingMethod CRUD APIs")
@RestController
@RequestMapping("/api/teaching-methods")
public class TeachingMethodController {

    private final TeachingMethodService teachingMethodService;

    public TeachingMethodController(TeachingMethodService teachingMethodService) {
        this.teachingMethodService = teachingMethodService;
    }

    @RequirePermission("TEACHING_METHOD:CREATE")
    @Operation(summary = "Create teaching method", description = "Create a new teaching method")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeachingMethodViewModal>> create(
        @Valid @RequestBody TeachingMethodCreateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(teachingMethodService.create(request)));
    }

    @RequirePermission("TEACHING_METHOD:READ")
    @Operation(summary = "Get teaching method", description = "Get teaching method by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeachingMethodViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(teachingMethodService.get(id)));
    }

    @RequirePermission("TEACHING_METHOD:READ")
    @Operation(summary = "List teaching methods", description = "List teaching methods with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<TeachingMethodViewModal>>> list(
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
        return ResponseEntity.ok(ApiResponse.success(teachingMethodService.list(name, comment, createdAt, pageable)));
    }

    @RequirePermission("TEACHING_METHOD:READ")
    @Operation(summary = "List teaching method selections", description = "List teaching method selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(teachingMethodService.listSelections()));
    }

    @RequirePermission("TEACHING_METHOD:UPDATE")
    @Operation(summary = "Update teaching method", description = "Update teaching method by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeachingMethodViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody TeachingMethodUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(teachingMethodService.update(id, request)));
    }

    @RequirePermission("TEACHING_METHOD:DELETE")
    @Operation(summary = "Delete teaching method", description = "Delete teaching method by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        teachingMethodService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
