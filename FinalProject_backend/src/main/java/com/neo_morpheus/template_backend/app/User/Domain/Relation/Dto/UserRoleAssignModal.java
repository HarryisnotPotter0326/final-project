package com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

@Schema(description = "指派角色到多個部門請求")
public record UserRoleAssignModal(
    @NotNull
    @Schema(description = "角色 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID roleId,
    @NotEmpty
    @Schema(description = "部門 ID 清單", example = "[\"550e8400-e29b-41d4-a716-446655440000\"]")
    List<UUID> deptIds
) {}
