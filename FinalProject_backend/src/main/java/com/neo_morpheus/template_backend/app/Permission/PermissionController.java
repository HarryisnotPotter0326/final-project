package com.neo_morpheus.template_backend.app.Permission;

import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionCreateModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionUpdateModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionViewModal;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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

@Tag(name = "Permission", description = "Permission CRUD APIs")
@RestController
@RequestMapping("/api/permissions")
public class PermissionController {

    private final PermissionService permissionService;

    public PermissionController(PermissionService permissionService) {
        this.permissionService = permissionService;
    }

    @RequirePermission("PERMISSION:CREATE")
    @Operation(summary = "Create permission", description = "Create a new permission")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<PermissionViewModal>> create(@Valid @RequestBody PermissionCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(permissionService.create(request)));
    }

    @RequirePermission("PERMISSION:READ")
    @Operation(summary = "Get permission", description = "Get a permission by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<PermissionViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(permissionService.get(id)));
    }

    @RequirePermission("PERMISSION:READ")
    @Operation(summary = "List permissions", description = "List permissions (optional module filter)")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<PermissionViewModal>>> list(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction,
        @RequestParam(required = false) String module
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(permissionService.listByModule(module, pageable)));
    }

    @RequirePermission("PERMISSION:UPDATE")
    @Operation(summary = "Update permission", description = "Update a permission by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<PermissionViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody PermissionUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(permissionService.update(id, request)));
    }

    @RequirePermission("PERMISSION:DELETE")
    @Operation(summary = "Delete permission", description = "Delete a permission by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        permissionService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
