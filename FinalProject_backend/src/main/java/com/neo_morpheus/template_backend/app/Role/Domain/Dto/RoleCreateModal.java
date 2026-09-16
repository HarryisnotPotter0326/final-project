package com.neo_morpheus.template_backend.app.Role.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

import com.neo_morpheus.template_backend.domain.Status;

@Schema(description = "建立角色請求")
public record RoleCreateModal(
    @NotNull
    @Schema(description = "所屬群組 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID groupId,
    @NotBlank
    @Size(max = 255)
    @Schema(description = "角色名稱", example = "班導師")
    String name,
    @NotNull
    @Schema(description = "角色狀態", example = "active")
    Status status,
    @Size(max = 1000)
    @Schema(description = "備註", example = "負責班級管理")
    String comment
) {}
