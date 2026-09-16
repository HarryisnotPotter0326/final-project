package com.neo_morpheus.template_backend.app.OperationLog;

import com.neo_morpheus.template_backend.app.OperationLog.Domain.Dto.OperationLogViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import java.time.LocalDateTime;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/operation-logs")
public class OperationLogController {

    private final OperationLogService operationLogService;

    public OperationLogController(OperationLogService operationLogService) {
        this.operationLogService = operationLogService;
    }

    @RequirePermission("OPERATION_LOG:READ")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<OperationLogViewModal>>> list(
        @RequestParam(required = false) UUID actorUserId,
        @RequestParam(required = false) UUID actorRoleId,
        @RequestParam(required = false) UUID deptId,
        @RequestParam(required = false) String method,
        @RequestParam(required = false) String path,
        @RequestParam(required = false) String action,
        @RequestParam(required = false) String targetType,
        @RequestParam(required = false) UUID targetId,
        @RequestParam(required = false) Boolean success,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime dateFrom,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime dateTo,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "occurredAt") String sortBy,
        @RequestParam(defaultValue = "DESC") String direction
    ) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(direction), sortBy));
        return ResponseEntity.ok(ApiResponse.success(operationLogService.list(
            actorUserId,
            actorRoleId,
            deptId,
            method,
            path,
            action,
            targetType,
            targetId,
            success,
            dateFrom,
            dateTo,
            pageable
        )));
    }
}
