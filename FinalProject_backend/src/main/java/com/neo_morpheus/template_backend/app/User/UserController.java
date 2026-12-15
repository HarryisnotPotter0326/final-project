package com.neo_morpheus.template_backend.app.User;

import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserCreateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserListViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserResetPasswordModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserUpdateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserDeptAssignModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserDeptIdsViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserDeptUpdateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserCurrentRoleViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleAssignModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleIdsViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleSwitchModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleUpdateModal;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.domain.UserStatus;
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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "User", description = "User CRUD APIs")
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    

    public UserController(
        UserService userService
    ) {
        this.userService = userService;
    }

    @RequirePermission("USER:CREATE")
    @Operation(summary = "Create user", description = "Create a new user")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserViewModal>> create(@Valid @RequestBody UserCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(userService.create(request)));
    }

    @RequirePermission("USER:READ")
    @Operation(summary = "Get user", description = "Get a user by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(userService.get(id)));
    }

    @RequirePermission("USER:READ")
    @Operation(summary = "List users", description = "List all users")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<UserListViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) UserStatus status,
        @RequestParam(required = false) String account,
        @RequestParam(required = false) LocalDateTime createdAt,
        @RequestParam(required = false) String roleName,
        @RequestParam(required = false) String deptName,
        @RequestParam(required = false) LocalDateTime lastLoginAt,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(userService.list(name, status, account, createdAt, roleName, deptName, lastLoginAt, pageable)));
    }

    @RequirePermission("USER:READ")
    @Operation(summary = "List user selections", description = "List user selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(userService.listSelections()));
    }

    @RequirePermission("USER:UPDATE")
    @Operation(summary = "Reset the password", description = "Reset the password of a user to new password")
    @PatchMapping(value = "/password", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody UserResetPasswordModal request) {
        userService.resetPassword(request);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @RequirePermission("USER:UPDATE")
    @Operation(summary = "Update user", description = "Update a user by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody UserUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(userService.update(id, request)));
    }

    @RequirePermission("USER:DELETE")
    @Operation(summary = "Delete user", description = "Delete a user by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        userService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @RequirePermission("USER:READ")
    @Operation(summary = "List user roles", description = "List all roles of a user")
    @GetMapping(value = "/{id}/roles", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserRoleIdsViewModal>> listUserRoles(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(userService.listUserRoles(id)));
    }

    @RequirePermission("USER:UPDATE")
    @Operation(summary = "Switch current role", description = "Switch current role of a user")
    @PatchMapping(value = "/roles/switch", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserCurrentRoleViewModal>> switchCurrentRole(
        @Valid @RequestBody UserRoleSwitchModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(userService.switchCurrentRole(request)));
    }

    @RequirePermission("USER:READ")
    @Operation(summary = "Get current role", description = "Get current role of a user")
    @GetMapping(value = "/{id}/roles/current", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserCurrentRoleViewModal>> getCurrentRole(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(userService.getCurrentRole(id)));
    }

    @RequirePermission("USER:READ")
    @Operation(summary = "List user depts", description = "List all departments of a user")
    @GetMapping(value = "/{id}/depts", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserDeptIdsViewModal>> listUserDepts(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(userService.listUserDepts(id)));
    }

    @RequirePermission("USER:CREATE")
    @Operation(summary = "Add user roles", description = "Add a role with departments to a user")
    @PostMapping(value = "/{id}/roles", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserRoleIdsViewModal>> addUserRole(
        @PathVariable UUID id,
        @Valid @RequestBody UserRoleAssignModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(userService.addUserRole(id, request)));
    }

    @RequirePermission("USER:CREATE")
    @Operation(summary = "Add user depts", description = "Add a department with roles to a user")
    @PostMapping(value = "/{id}/depts", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserDeptIdsViewModal>> addUserDept(
        @PathVariable UUID id,
        @Valid @RequestBody UserDeptAssignModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(userService.addUserDept(id, request)));
    }

    @RequirePermission("USER:UPDATE")
    @Operation(summary = "Update user role depts", description = "Replace departments for a role of a user")
    @PutMapping(value = "/{id}/roles/{roleId}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserRoleIdsViewModal>> updateUserRole(
        @PathVariable UUID id,
        @PathVariable UUID roleId,
        @Valid @RequestBody UserRoleUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(userService.updateUserRole(id, roleId, request)));
    }

    @RequirePermission("USER:UPDATE")
    @Operation(summary = "Update user dept roles", description = "Replace roles for a department of a user")
    @PutMapping(value = "/{id}/depts/{deptId}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserDeptIdsViewModal>> updateUserDept(
        @PathVariable UUID id,
        @PathVariable UUID deptId,
        @Valid @RequestBody UserDeptUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(userService.updateUserDept(id, deptId, request)));
    }

    @RequirePermission("USER:DELETE")
    @Operation(summary = "Remove user role", description = "Remove a role with departments from a user")
    @DeleteMapping(value = "/{id}/roles/{roleId}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserRoleIdsViewModal>> removeUserRole(
        @PathVariable UUID id,
        @PathVariable UUID roleId,
        @Valid @RequestBody UserRoleUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(userService.removeUserRole(id, roleId, request)));
    }

    @RequirePermission("USER:DELETE")
    @Operation(summary = "Remove user dept", description = "Remove a department with roles from a user")
    @DeleteMapping(value = "/{id}/depts/{deptId}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<UserDeptIdsViewModal>> removeUserDept(
        @PathVariable UUID id,
        @PathVariable UUID deptId,
        @Valid @RequestBody UserDeptUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(userService.removeUserDept(id, deptId, request)));
    }
}
