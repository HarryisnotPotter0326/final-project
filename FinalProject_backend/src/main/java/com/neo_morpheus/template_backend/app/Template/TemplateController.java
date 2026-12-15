package com.neo_morpheus.template_backend.app.Template;

import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseScheduleViewModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateAlertViewModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateCreateModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateDuplicateModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateGenerateCoursesModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateGenerationWeekViewModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateUpdateModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.SelectionView;
import jakarta.validation.Valid;
import java.time.LocalDate;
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

@RestController
@DeptRequire
@RequestMapping("/api/template")
public class TemplateController {

    private final TemplateService templateService;
    private final TemplateCourseGenerationService templateCourseGenerationService;

    public TemplateController(
        TemplateService templateService,
        TemplateCourseGenerationService templateCourseGenerationService
    ) {
        this.templateService = templateService;
        this.templateCourseGenerationService = templateCourseGenerationService;
    }

    @RequirePermission("TEMPLATE:CREATE")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TemplateViewModal>> create(@Valid @RequestBody TemplateCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(templateService.create(request)));
    }

    @RequirePermission("TEMPLATE:CREATE")
    @PostMapping(value = "/duplicate", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TemplateViewModal>> duplicate(@Valid @RequestBody TemplateDuplicateModal request) {
        return ResponseEntity.ok(ApiResponse.success(templateService.duplicate(request)));
    }

    @RequirePermission("TEMPLATE:CREATE")
    @PostMapping(value = "/{id}/generate", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> generate(
        @PathVariable UUID id,
        @Valid @RequestBody TemplateGenerateCoursesModal request
    ) {
        templateCourseGenerationService.generate(id, request.startDate(), request.endDate());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @RequirePermission("TEMPLATE:READ")
    @GetMapping(value = "/{id}/generation-preview", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<TemplateGenerationWeekViewModal>>> generationPreview(
        @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(templateCourseGenerationService.preview(id)));
    }

    @RequirePermission("TEMPLATE:READ")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TemplateViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(templateService.get(id)));
    }

    @RequirePermission("TEMPLATE:READ")
    @GetMapping(value = "/{id}/schedule", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<CourseScheduleViewModal>> schedule(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(templateService.getSchedule(id)));
    }

    @RequirePermission("TEMPLATE:READ")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<TemplateViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) LocalDate startDate,
        @RequestParam(required = false) LocalDate endDate,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            templateService.list(
                name,
                startDate,
                endDate,
                PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(direction), sortBy))
            )
        ));
    }

    @RequirePermission("TEMPLATE:READ")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(templateService.listSelections()));
    }

    @RequirePermission("TEMPLATE:READ")
    @GetMapping(value = "/alert", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TemplateAlertViewModal>> alert() {
        return ResponseEntity.ok(ApiResponse.success(templateService.getAlert()));
    }

    @RequirePermission("TEMPLATE:UPDATE")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TemplateViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody TemplateUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(templateService.update(id, request)));
    }

    @RequirePermission("TEMPLATE:DELETE")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        templateService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
