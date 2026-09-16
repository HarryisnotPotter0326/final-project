package com.neo_morpheus.template_backend.app.Dept;

import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptCreateModal;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptUpdateModal;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptViewModal;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.SelectionView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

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

@Tag(name = "Dept", description = "Department CRUD APIs")
@RestController
@RequestMapping("/api/depts")
public class DeptController {

    private final DeptService deptService;

    public DeptController(DeptService deptService) {
        this.deptService = deptService;
    }

    @RequirePermission("DEPT:CREATE")
    @Operation(summary = "Create dept", description = "Create a new department")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<DeptViewModal>> create(@Valid @RequestBody DeptCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(deptService.create(request)));
    }

    @RequirePermission("DEPT:READ")
    @Operation(summary = "Get dept", description = "Get a department by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<DeptViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(deptService.get(id)));
    }

    @RequirePermission("DEPT:READ")
    @Operation(summary = "List depts", description = "List all departments")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<DeptViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(deptService.list(name, pageable)));
    }

    @RequirePermission("DEPT:READ")
    @Operation(summary = "List dept selections", description = "List dept selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(deptService.listSelections()));
    }

    @RequirePermission("DEPT:UPDATE")
    @Operation(summary = "Update dept", description = "Update a department by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<DeptViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody DeptUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(deptService.update(id, request)));
    }

    @RequirePermission("DEPT:DELETE")
    @Operation(summary = "Delete dept", description = "Delete a department by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        deptService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
