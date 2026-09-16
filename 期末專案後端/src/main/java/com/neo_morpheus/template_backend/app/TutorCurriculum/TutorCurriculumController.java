package com.neo_morpheus.template_backend.app.TutorCurriculum;

import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto.TutorCurriculumCreateModal;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto.TutorCurriculumUpdateModal;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto.TutorCurriculumViewModal;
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
@RequestMapping("/api/template/tutor")
public class TutorCurriculumController {

    private final TutorCurriculumService tutorCurriculumService;

    public TutorCurriculumController(TutorCurriculumService tutorCurriculumService) {
        this.tutorCurriculumService = tutorCurriculumService;
    }

    @RequirePermission("TEMPLATE_TUTOR:CREATE")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TutorCurriculumViewModal>> create(@Valid @RequestBody TutorCurriculumCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(tutorCurriculumService.create(request)));
    }

    @RequirePermission("TEMPLATE_TUTOR:READ")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TutorCurriculumViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(tutorCurriculumService.get(id)));
    }

    @RequirePermission("TEMPLATE_TUTOR:READ")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<TutorCurriculumViewModal>>> list(@RequestParam(required = false) UUID templateId) {
        return ResponseEntity.ok(ApiResponse.success(tutorCurriculumService.list(templateId)));
    }

    @RequirePermission("TEMPLATE_TUTOR:UPDATE")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TutorCurriculumViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody TutorCurriculumUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(tutorCurriculumService.update(id, request)));
    }

    @RequirePermission("TEMPLATE_TUTOR:DELETE")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        tutorCurriculumService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
