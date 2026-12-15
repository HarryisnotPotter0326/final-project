package com.neo_morpheus.template_backend.app.TeacherLevel;

import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelCreateModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelCombinationViewModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelUpdateModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelViewModal;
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

@Tag(name = "TeacherLevel", description = "Teacher level CRUD APIs")
@RestController
@RequestMapping("/api/teacher-levels")
public class TeacherLevelController {

    private final TeacherLevelService teacherLevelService;

    public TeacherLevelController(TeacherLevelService teacherLevelService) {
        this.teacherLevelService = teacherLevelService;
    }

    @RequirePermission("TEACHER_LEVEL:CREATE")
    @Operation(summary = "Create teacher level", description = "Create a new teacher level")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeacherLevelViewModal>> create(
        @Valid @RequestBody TeacherLevelCreateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(teacherLevelService.create(request)));
    }

    @RequirePermission("TEACHER_LEVEL:READ")
    @Operation(summary = "Get teacher level", description = "Get teacher level by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeacherLevelViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(teacherLevelService.get(id)));
    }

    @RequirePermission("TEACHER_LEVEL:READ")
    @Operation(summary = "List teacher level combinations by numbers of week", description = "Enumerate teacher level combinations by numbers of week")
    @GetMapping(value = "/number_of_weeks/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<TeacherLevelCombinationViewModal>>> listCombinationsByNumbersOfWeek(
        @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(teacherLevelService.listCombinationsByNumbersOfWeek(id)));
    }

    @RequirePermission("TEACHER_LEVEL:READ")
    @Operation(summary = "List teacher levels", description = "List teacher levels with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<TeacherLevelViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) String comment,
        @RequestParam(required = false) LocalDateTime createdAt,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(teacherLevelService.list(name, comment, createdAt, pageable)));
    }

    @RequirePermission("TEACHER_LEVEL:READ")
    @Operation(summary = "List teacher level selections", description = "List teacher level selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(teacherLevelService.listSelections()));
    }

    @RequirePermission("TEACHER_LEVEL:UPDATE")
    @Operation(summary = "Update teacher level", description = "Update teacher level by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeacherLevelViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody TeacherLevelUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(teacherLevelService.update(id, request)));
    }

    @RequirePermission("TEACHER_LEVEL:DELETE")
    @Operation(summary = "Delete teacher level", description = "Delete teacher level by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        teacherLevelService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
