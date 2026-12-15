package com.neo_morpheus.template_backend.app.TutorDuty;

import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyAttendViewModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyAttendanceBatchUpdateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyCreateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyUpdateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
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
@RequestMapping("/api/course/tutor")
public class TutorDutyController {

    private final TutorDutyService tutorDutyService;

    public TutorDutyController(TutorDutyService tutorDutyService) {
        this.tutorDutyService = tutorDutyService;
    }

    @RequirePermission("COURSE_TUTOR:CREATE")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TutorDutyViewModal>> create(@Valid @RequestBody TutorDutyCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(tutorDutyService.create(request)));
    }

    @RequirePermission("COURSE_TUTOR:READ")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TutorDutyViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(tutorDutyService.get(id)));
    }

    @RequirePermission("COURSE_TUTOR:READ")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<TutorDutyViewModal>>> list(
        @RequestParam(required = false) UUID teacherId,
        @RequestParam(required = false) LocalDate dateFrom,
        @RequestParam(required = false) LocalDate dateTo,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "date") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            tutorDutyService.list(
                teacherId,
                dateFrom,
                dateTo,
                PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(direction), sortBy))
            )
        ));
    }

    @RequirePermission("COURSE_TUTOR:UPDATE")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<TutorDutyViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody TutorDutyUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(tutorDutyService.update(id, request)));
    }

    @RequirePermission("COURSE_TUTOR:UPDATE")
    @PutMapping(value = "/attendance", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<TutorDutyAttendViewModal>>> updateAttendance(
        @Valid @RequestBody TutorDutyAttendanceBatchUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(tutorDutyService.updateAttendance(request)));
    }

    @RequirePermission("COURSE_TUTOR:DELETE")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        tutorDutyService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
