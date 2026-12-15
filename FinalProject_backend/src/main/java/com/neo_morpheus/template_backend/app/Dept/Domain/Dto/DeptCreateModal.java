package com.neo_morpheus.template_backend.app.Dept.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

import com.neo_morpheus.template_backend.domain.Status;

@Schema(description = "建立部門請求")
public record DeptCreateModal(
    @NotNull
    @Schema(description = "上層部門 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID parentId,
    @NotBlank
    @Size(max = 255)
    @Schema(description = "部門名稱", example = "教務處")
    String name,
    @Schema(description = "部門狀態，未提供時預設為 active", example = "active", nullable = true)
    Status status,
    @Size(max = 1000)
    @Schema(description = "備註", example = "負責課程規劃")
    String comment
) {}
