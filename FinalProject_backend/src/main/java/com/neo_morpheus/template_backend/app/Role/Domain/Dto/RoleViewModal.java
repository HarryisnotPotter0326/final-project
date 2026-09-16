package com.neo_morpheus.template_backend.app.Role.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

import com.neo_morpheus.template_backend.domain.Status;

@Schema(description = "角色資料")
public record RoleViewModal(
    @Schema(description = "角色 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,
    @Schema(description = "所屬群組 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID groupId,
    @Schema(description = "所屬群組名稱", example = "系統管理")
    String groupName,
    @Schema(description = "角色名稱", example = "班導師")
    String name,
    @Schema(description = "角色狀態", example = "active")
    Status status,
    @Schema(description = "備註", example = "負責班級管理")
    String comment
) {}
