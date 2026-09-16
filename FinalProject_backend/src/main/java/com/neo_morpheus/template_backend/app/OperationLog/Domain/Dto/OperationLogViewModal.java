package com.neo_morpheus.template_backend.app.OperationLog.Domain.Dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record OperationLogViewModal(
    UUID id,
    String traceId,
    LocalDateTime occurredAt,
    UUID actorUserId,
    String actorUserName,
    String actorAccount,
    UUID actorRoleId,
    String actorRoleName,
    List<UUID> actorDeptIds,
    List<Map<String, Object>> actorDeptSnapshot,
    UUID targetDeptId,
    String httpMethod,
    String path,
    String queryString,
    String action,
    String module,
    String targetType,
    UUID targetId,
    Map<String, Object> requestHeaders,
    Object requestBody,
    String bodyOmittedReason,
    Integer statusCode,
    Boolean success,
    String errorCode,
    String errorMessage,
    String clientIp,
    String userAgent,
    Integer latencyMs
) {
}
