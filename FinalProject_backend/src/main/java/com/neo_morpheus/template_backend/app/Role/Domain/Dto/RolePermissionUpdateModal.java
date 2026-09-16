package com.neo_morpheus.template_backend.app.Role.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

@Schema(description = "更新角色權限請求")
public record RolePermissionUpdateModal(
    @NotNull
    @Schema(description = "權限 ID 清單", example = "[\"550e8400-e29b-41d4-a716-446655440000\"]")
    List<UUID> permissionIds
) {}
