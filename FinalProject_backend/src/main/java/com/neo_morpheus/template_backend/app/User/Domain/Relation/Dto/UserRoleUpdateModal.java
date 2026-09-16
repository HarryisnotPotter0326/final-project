package com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;
import java.util.UUID;

@Schema(description = "更新角色可見部門請求")
public record UserRoleUpdateModal(
    @NotEmpty
    @Schema(description = "部門 ID 清單", example = "[\"550e8400-e29b-41d4-a716-446655440000\"]")
    List<UUID> deptIds
) {}
