package com.neo_morpheus.template_backend.app.FrontendRouteAccess.Domain.Dto;

import java.util.Map;
import java.util.UUID;

public record FrontendRouteAccessViewModal(
    UUID ruleId,
    UUID deptId,
    UUID roleId,
    FrontendRouteAccessContextViewModal context,
    Map<String, Object> config
) {
    public record FrontendRouteAccessContextViewModal(
        UUID userId,
        UUID roleId,
        String roleName,
        UUID deptId,
        String deptName,
        Integer deptLevel
    ) {
    }
}
