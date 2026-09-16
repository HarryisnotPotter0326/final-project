package com.neo_morpheus.template_backend.app.Course;

import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendanceBatchUpdateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendViewModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseCreateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseScheduleViewModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseSplitModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseUpdateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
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
@RequestMapping("/api/course")
public class CourseController {

    private final CourseService courseService;

    public CourseController(CourseService courseService) {
        this.courseService = courseService;
    }

    @RequirePermission("COURSE:CREATE")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<CourseViewModal>> create(@Valid @RequestBody CourseCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(courseService.create(request)));
    }

    @RequirePermission("COURSE:READ")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<CourseViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(courseService.get(id)));
    }

    @RequirePermission("COURSE:READ")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<CourseViewModal>>> list(
        @RequestParam(required = false) String studentName,
        @RequestParam(required = false) String teacherName,
        @RequestParam(required = false) String type,
        @RequestParam(required = false) UUID subjectId,
        @RequestParam(required = false) LocalDate dateFrom,
        @RequestParam(required = false) LocalDate dateTo,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "date") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            courseService.list(
                studentName,
                teacherName,
                type,
                subjectId,
                dateFrom,
                dateTo,
                PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(direction), sortBy))
            )
        ));
    }

    @RequirePermission("COURSE:READ")
    @GetMapping(value = "/schedule", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<CourseScheduleViewModal>> schedule(
        @RequestParam(name = "start_date") LocalDate startDate,
        @RequestParam(name = "end_date") LocalDate endDate,
        @RequestParam(name = "student_id", required = false) UUID studentId,
        @RequestParam(name = "studnet_id", required = false) UUID legacyStudentId
    ) {
        UUID resolvedStudentId = studentId != null ? studentId : legacyStudentId;
        return ResponseEntity.ok(ApiResponse.success(courseService.getSchedule(startDate, endDate, resolvedStudentId)));
    }

    @RequirePermission("COURSE:UPDATE")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<CourseViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody CourseUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(courseService.update(id, request)));
    }

    @RequirePermission("COURSE:UPDATE")
    @PostMapping(value = "/{id}/split", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<CourseViewModal>>> split(
        @PathVariable UUID id,
        @Valid @RequestBody CourseSplitModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(courseService.split(id, request)));
    }

    @RequirePermission("COURSE:DELETE")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        courseService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @RequirePermission("COURSE_ATTENDANCE:UPDATE")
    @PutMapping(value = "/attendance", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<CourseAttendViewModal>>> updateAttendance(
        @Valid @RequestBody CourseAttendanceBatchUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(courseService.updateAttendance(request)));
    }
}
