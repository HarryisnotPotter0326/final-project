package com.neo_morpheus.template_backend.app.FrontendRouteAccess;

import com.neo_morpheus.template_backend.app.FrontendRouteAccess.Domain.Dto.FrontendRouteAccessViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.ApiResponse;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@DeptRequire
@RequestMapping("/api/frontend-route-access")
public class FrontendRouteAccessController {

    private final FrontendRouteAccessService frontendRouteAccessService;

    public FrontendRouteAccessController(FrontendRouteAccessService frontendRouteAccessService) {
        this.frontendRouteAccessService = frontendRouteAccessService;
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<FrontendRouteAccessViewModal>> resolve(
        @RequestParam(required = false) UUID deptId
    ) {
        return ResponseEntity.ok(ApiResponse.success(frontendRouteAccessService.resolve(deptId)));
    }
}
