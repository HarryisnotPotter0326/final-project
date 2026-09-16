package com.neo_morpheus.template_backend.app.Permission.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

import com.neo_morpheus.template_backend.domain.Status;

@Schema(description = "權限資料")
public record PermissionViewModal(
    @Schema(description = "權限 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,
    @Schema(description = "權限代碼", example = "user.read")
    String code,
    @Schema(description = "權限名稱", example = "查看使用者")
    String name,
    @Schema(description = "權限描述", example = "允許讀取使用者資料")
    String description,
    @Schema(description = "模組名稱", example = "user")
    String module,
    @Schema(description = "權限狀態", example = "active")
    Status status
) {}
