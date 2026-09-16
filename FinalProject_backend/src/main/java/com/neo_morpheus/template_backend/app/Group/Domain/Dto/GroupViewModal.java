package com.neo_morpheus.template_backend.app.Group.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

import com.neo_morpheus.template_backend.domain.Status;

@Schema(description = "群組資料")
public record GroupViewModal(
    @Schema(description = "群組 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,
    @Schema(description = "群組名稱", example = "系統管理")
    String name,
    @Schema(description = "群組狀態", example = "active")
    Status status,
    @Schema(description = "備註", example = "系統核心權限群組")
    String comment
) {}
