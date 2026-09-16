package com.neo_morpheus.template_backend.app.Group;

import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupCreateModal;
import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupUpdateModal;
import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupViewModal;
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

@Tag(name = "Group", description = "Group CRUD APIs")
@RestController
@RequestMapping("/api/groups")
public class GroupController {

    private final GroupService groupService;

    public GroupController(GroupService groupService) {
        this.groupService = groupService;
    }

    @RequirePermission("GROUP:CREATE")
    @Operation(summary = "Create group", description = "Create a new group")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<GroupViewModal>> create(@Valid @RequestBody GroupCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(groupService.create(request)));
    }

    @RequirePermission("GROUP:READ")
    @Operation(summary = "Get group", description = "Get a group by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<GroupViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(groupService.get(id)));
    }

    @RequirePermission("GROUP:READ")
    @Operation(summary = "List groups", description = "List all groups")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<GroupViewModal>>> list(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(groupService.list(pageable)));
    }

    @RequirePermission("GROUP:READ")
    @Operation(summary = "List group selections", description = "List group selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(groupService.listSelections()));
    }

    @RequirePermission("GROUP:UPDATE")
    @Operation(summary = "Update group", description = "Update a group by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<GroupViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody GroupUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(groupService.update(id, request)));
    }

    @RequirePermission("GROUP:DELETE")
    @Operation(summary = "Delete group", description = "Delete a group by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        groupService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
