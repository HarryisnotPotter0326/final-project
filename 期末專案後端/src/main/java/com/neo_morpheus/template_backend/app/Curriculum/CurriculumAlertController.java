package com.neo_morpheus.template_backend.app.Curriculum;

import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@DeptRequire
@RequestMapping("/api/template/curriculum")
public class CurriculumAlertController {

    private final CurriculumService curriculumService;

    public CurriculumAlertController(CurriculumService curriculumService) {
        this.curriculumService = curriculumService;
    }

    @RequirePermission("TEMPLATE_CURRICULUM:READ")
    @GetMapping(value = "/alert-message", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<String>>> alertMessage() {
        return ResponseEntity.ok(ApiResponse.success(curriculumService.listAlertMessages()));
    }
}
