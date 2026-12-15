package com.neo_morpheus.template_backend.app.Teacher;

import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherCreateModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherSearchModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherUpdateModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherViewModel;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.SelectionView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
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

@Tag(name = "Teacher", description = "Teacher CRUD APIs")
@RestController
@RequestMapping("/api/teachers")
public class TeacherController {

    private final TeacherService teacherService;

    public TeacherController(TeacherService teacherService) {
        this.teacherService = teacherService;
    }

    @RequirePermission("TEACHER:CREATE")
    @Operation(summary = "Create teacher")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeacherViewModel>> create(@Valid @RequestBody TeacherCreateModel request) {
        return ResponseEntity.ok(ApiResponse.success(teacherService.create(request)));
    }

    @RequirePermission("TEACHER:READ")
    @Operation(summary = "Get teacher")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeacherViewModel>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(teacherService.get(id)));
    }

    @RequirePermission("TEACHER:READ")
    @Operation(summary = "List teachers", description = "List teachers with optional filters")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<TeacherSearchModel>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hireDateStart,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hireDateEnd,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate trainingDateStart,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate trainingDateEnd,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(
            ApiResponse.success(
                teacherService.list(name, hireDateStart, hireDateEnd, trainingDateStart, trainingDateEnd, pageable)
            )
        );
    }

    @RequirePermission("TEACHER:READ")
    @Operation(summary = "List teacher selections", description = "List teacher selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(teacherService.listSelections()));
    }

    @RequirePermission("TEACHER:READ")
    @Operation(summary = "List teacher course selections", description = "List teachers available for the given course date and time")
    @GetMapping(value = "/course/selection", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listCourseSelections(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
        @RequestParam LocalTime startTime,
        @RequestParam LocalTime endTime
    ) {
        return ResponseEntity.ok(ApiResponse.success(teacherService.listCourseSelections(date, startTime, endTime)));
    }

    @RequirePermission("TEACHER:UPDATE")
    @Operation(summary = "Update teacher")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TeacherViewModel>> update(
        @PathVariable UUID id,
        @Valid @RequestBody TeacherUpdateModel request
    ) {
        return ResponseEntity.ok(ApiResponse.success(teacherService.update(id, request)));
    }

    @RequirePermission("TEACHER:DELETE")
    @Operation(summary = "Delete teacher")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        teacherService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
