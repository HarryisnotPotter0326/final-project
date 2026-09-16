package com.neo_morpheus.template_backend.app.MasterData;

import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataCreateModal;
import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataUpdateModal;
import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataViewModal;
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

@Tag(name = "MasterData", description = "MasterData CRUD APIs")
@RestController
@RequestMapping("/api/master-data")
public class MasterDataController {

    private final MasterDataService masterDataService;

    public MasterDataController(MasterDataService masterDataService) {
        this.masterDataService = masterDataService;
    }

    @RequirePermission("MASTER_DATA:CREATE")
    @Operation(summary = "Create master data", description = "Create a new master data")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<MasterDataViewModal>> create(
        @Valid @RequestBody MasterDataCreateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(masterDataService.create(request)));
    }

    @RequirePermission("MASTER_DATA:READ")
    @Operation(summary = "Get master data", description = "Get master data by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<MasterDataViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(masterDataService.get(id)));
    }

    @RequirePermission("MASTER_DATA:READ")
    @Operation(summary = "List master data", description = "List master data with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<MasterDataViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) String value,
        @RequestParam(required = false) String description,
        @RequestParam(required = false) LocalDateTime createdAt,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(masterDataService.list(name, value, description, createdAt, pageable)));
    }

    @RequirePermission("MASTER_DATA:READ")
    @Operation(summary = "List master data selections", description = "List master data selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(masterDataService.listSelections()));
    }

    @RequirePermission("MASTER_DATA:UPDATE")
    @Operation(summary = "Update master data", description = "Update master data by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<MasterDataViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody MasterDataUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(masterDataService.update(id, request)));
    }

    @RequirePermission("MASTER_DATA:DELETE")
    @Operation(summary = "Delete master data", description = "Delete master data by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        masterDataService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
