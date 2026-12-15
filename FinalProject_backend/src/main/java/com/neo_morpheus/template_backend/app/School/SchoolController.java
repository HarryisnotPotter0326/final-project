package com.neo_morpheus.template_backend.app.School;

import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolCreateModal;
import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolUpdateModal;
import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolViewModal;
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

@Tag(name = "School", description = "School CRUD APIs")
@RestController
@RequestMapping("/api/schools")
public class SchoolController {

    private final SchoolService schoolService;

    public SchoolController(SchoolService schoolService) {
        this.schoolService = schoolService;
    }

    @RequirePermission("SCHOOL:CREATE")
    @Operation(summary = "Create school", description = "Create a new school")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SchoolViewModal>> create(@Valid @RequestBody SchoolCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(schoolService.create(request)));
    }

    @RequirePermission("SCHOOL:READ")
    @Operation(summary = "Get school", description = "Get a school by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SchoolViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(schoolService.get(id)));
    }

    @RequirePermission("SCHOOL:READ")
    @Operation(summary = "List schools", description = "List schools with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<SchoolViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) String address,
        @RequestParam(required = false) String comment,
        @RequestParam(required = false) LocalDateTime createdAt,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(schoolService.list(name, address, comment, createdAt, pageable)));
    }

    @RequirePermission("SCHOOL:READ")
    @Operation(summary = "List school selections", description = "List school selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(schoolService.listSelections()));
    }

    @RequirePermission("SCHOOL:UPDATE")
    @Operation(summary = "Update school", description = "Update a school by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<SchoolViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody SchoolUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(schoolService.update(id, request)));
    }

    @RequirePermission("SCHOOL:DELETE")
    @Operation(summary = "Delete school", description = "Delete a school by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        schoolService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
