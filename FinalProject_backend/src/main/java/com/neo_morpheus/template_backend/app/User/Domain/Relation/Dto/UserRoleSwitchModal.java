package com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

@Schema(description = "切換當前角色請求")
public record UserRoleSwitchModal(
    @NotNull
    @Schema(description = "目標角色 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID roleId
) {}
