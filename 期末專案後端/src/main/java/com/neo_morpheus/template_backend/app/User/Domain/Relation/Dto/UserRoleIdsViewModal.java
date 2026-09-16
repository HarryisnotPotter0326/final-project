package com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import java.util.UUID;

@Schema(description = "使用者角色 ID 清單")
public record UserRoleIdsViewModal(
    @Schema(description = "角色 ID 清單", example = "[\"550e8400-e29b-41d4-a716-446655440000\"]")
    List<UUID> roleIds
) {}
