package com.neo_morpheus.template_backend.app.Curriculum;

import com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto.CurriculumCreateModal;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto.CurriculumUpdateModal;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto.CurriculumViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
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
@DeptRequire
@RequestMapping("/api/template/curriculum")
public class CurriculumController {

    private final CurriculumService curriculumService;

    public CurriculumController(CurriculumService curriculumService) {
        this.curriculumService = curriculumService;
    }

    @RequirePermission("TEMPLATE_CURRICULUM:CREATE")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<CurriculumViewModal>> create(@Valid @RequestBody CurriculumCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(curriculumService.create(request)));
    }

    @RequirePermission("TEMPLATE_CURRICULUM:READ")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<CurriculumViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(curriculumService.get(id)));
    }

    @RequirePermission("TEMPLATE_CURRICULUM:READ")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<CurriculumViewModal>>> list(@RequestParam(required = false) UUID templateId) {
        return ResponseEntity.ok(ApiResponse.success(curriculumService.list(templateId)));
    }

    @RequirePermission("TEMPLATE_CURRICULUM:UPDATE")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<CurriculumViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody CurriculumUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(curriculumService.update(id, request)));
    }

    @RequirePermission("TEMPLATE_CURRICULUM:DELETE")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        curriculumService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
