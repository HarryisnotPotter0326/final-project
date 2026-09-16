package com.neo_morpheus.template_backend.app.Role;

import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionViewModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleCreateModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RolePermissionUpdateModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleUpdateModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleViewModal;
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

@Tag(name = "Role", description = "Role CRUD APIs")
@RestController
@RequestMapping("/api/roles")
public class RoleController {

    private final RoleService roleService;

    public RoleController(RoleService roleService) {
        this.roleService = roleService;
    }

    @RequirePermission("ROLE:CREATE")
    @Operation(summary = "Create role", description = "Create a new role")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<RoleViewModal>> create(@Valid @RequestBody RoleCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(roleService.create(request)));
    }

    @RequirePermission("ROLE:READ")
    @Operation(summary = "Get role", description = "Get a role by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<RoleViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(roleService.get(id)));
    }

    @RequirePermission("ROLE:READ")
    @Operation(summary = "List roles", description = "List all roles")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<RoleViewModal>>> list(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(roleService.list(pageable)));
    }

    @RequirePermission("ROLE:READ")
    @Operation(summary = "List role selections", description = "List role selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(roleService.listSelections()));
    }

    @RequirePermission("ROLE:UPDATE")
    @Operation(summary = "Update role", description = "Update a role by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<RoleViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody RoleUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(roleService.update(id, request)));
    }

    @RequirePermission("ROLE:DELETE")
    @Operation(summary = "Delete role", description = "Delete a role by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        roleService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @RequirePermission("ROLE:READ")
    @Operation(summary = "List role permissions", description = "List all permissions of a role")
    @GetMapping(value = "/{id}/permissions", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<PermissionViewModal>>> listPermissions(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(roleService.listPermissions(id)));
    }

    @RequirePermission("ROLE:CREATE")
    @Operation(summary = "Add role permissions", description = "Add permissions to a role")
    @PostMapping(value = "/{id}/permissions", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<PermissionViewModal>>> addPermissions(
        @PathVariable UUID id,
        @Valid @RequestBody RolePermissionUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(roleService.addPermissions(id, request.permissionIds())));
    }

    @RequirePermission("ROLE:UPDATE")
    @Operation(summary = "Replace role permissions", description = "Replace permissions of a role")
    @PutMapping(value = "/{id}/permissions", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<PermissionViewModal>>> replacePermissions(
        @PathVariable UUID id,
        @Valid @RequestBody RolePermissionUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(roleService.replacePermissions(id, request.permissionIds())));
    }

    @RequirePermission("ROLE:DELETE")
    @Operation(summary = "Remove role permissions", description = "Remove permissions from a role")
    @DeleteMapping(value = "/{id}/permissions", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<PermissionViewModal>>> removePermissions(
        @PathVariable UUID id,
        @Valid @RequestBody RolePermissionUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(roleService.removePermissions(id, request.permissionIds())));
    }
}
