package com.neo_morpheus.template_backend.app.TuitionFeeVersion;

import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionCreateModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionUpdateModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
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

@RestController
@RequestMapping("/api/tuition-fee-versions")
public class TuitionFeeVersionController {

    private final TuitionFeeVersionService tuitionFeeVersionService;

    public TuitionFeeVersionController(TuitionFeeVersionService tuitionFeeVersionService) {
        this.tuitionFeeVersionService = tuitionFeeVersionService;
    }

    @RequirePermission("TUITION_FEE:CREATE")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TuitionFeeVersionViewModal>> create(@Valid @RequestBody TuitionFeeVersionCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(tuitionFeeVersionService.create(request)));
    }

    @RequirePermission("TUITION_FEE:READ")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TuitionFeeVersionViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(tuitionFeeVersionService.get(id)));
    }

    @RequirePermission("TUITION_FEE:READ")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<TuitionFeeVersionViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "effectiveDate") String sortBy,
        @RequestParam(defaultValue = "DESC") String direction
    ) {
        return ResponseEntity.ok(ApiResponse.success(tuitionFeeVersionService.list(
            name,
            PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(direction), sortBy))
        )));
    }

    @RequirePermission("TUITION_FEE:UPDATE")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TuitionFeeVersionViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody TuitionFeeVersionUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(tuitionFeeVersionService.update(id, request)));
    }

    @RequirePermission("TUITION_FEE:DELETE")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        tuitionFeeVersionService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
