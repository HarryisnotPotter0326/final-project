package com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "目前角色資料")
public record UserCurrentRoleViewModal(
    @Schema(description = "角色 ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID roleId
) {}
