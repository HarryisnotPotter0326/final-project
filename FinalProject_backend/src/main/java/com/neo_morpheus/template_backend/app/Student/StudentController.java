package com.neo_morpheus.template_backend.app.Student;

import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentCreateModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentUpdateModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.SelectionView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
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

@Tag(name = "Student", description = "Student CRUD APIs")
@RestController
@RequestMapping("/api/students")
public class StudentController {

    private final StudentService studentService;

    public StudentController(StudentService studentService) {
        this.studentService = studentService;
    }

    @RequirePermission("STUDENT:CREATE")
    @DeptRequire
    @Operation(summary = "Create student", description = "Create a new student")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<StudentViewModal>> create(@Valid @RequestBody StudentCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(studentService.create(request)));
    }

    @RequirePermission("STUDENT:READ")
    @DeptRequire
    @Operation(summary = "Get student", description = "Get student by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<StudentViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(studentService.get(id)));
    }

    @RequirePermission("STUDENT:READ")
    @DeptRequire
    @Operation(summary = "List students", description = "List students with filters and pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<StudentViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) UUID gradeId,
        @RequestParam(required = false) UUID schoolId,
        @RequestParam(required = false) UUID deptId,
        @RequestParam(required = false) BigDecimal remainingClassesLt,
        @RequestParam(required = false) BigDecimal remainingClassesPercentLt,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(
            ApiResponse.success(
                studentService.list(
                    name,
                    gradeId,
                    schoolId,
                    deptId,
                    remainingClassesLt,
                    remainingClassesPercentLt,
                    pageable
                )
            )
        );
    }

    @RequirePermission("STUDENT:READ")
    @DeptRequire
    @Operation(summary = "List student selections", description = "List student selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(studentService.listSelections()));
    }

    @RequirePermission("STUDENT:READ")
    @DeptRequire
    @Operation(summary = "List student course selections", description = "List students who still have remaining hours for the given subject and teaching method")
    @GetMapping(value = "/course/selection", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listCourseSelections(
        @RequestParam UUID subjectId,
        @RequestParam UUID teachingMethodId
    ) {
        return ResponseEntity.ok(ApiResponse.success(studentService.listCourseSelections(subjectId, teachingMethodId)));
    }

    @RequirePermission("STUDENT:UPDATE")
    @DeptRequire
    @Operation(summary = "Update student", description = "Update student by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<StudentViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody StudentUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(studentService.update(id, request)));
    }

    @RequirePermission("STUDENT:DELETE")
    @DeptRequire
    @Operation(summary = "Delete student", description = "Delete student by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        studentService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
