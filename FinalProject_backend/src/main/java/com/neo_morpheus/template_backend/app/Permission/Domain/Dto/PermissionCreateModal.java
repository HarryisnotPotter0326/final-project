package com.neo_morpheus.template_backend.app.Permission.Domain.Dto;

import com.neo_morpheus.template_backend.domain.Status;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "建立權限請求")
public record PermissionCreateModal(
    @NotBlank
    @Size(max = 255)
    @Schema(description = "權限代碼", example = "user.read")
    String code,
    @NotBlank
    @Size(max = 255)
    @Schema(description = "權限名稱", example = "查看使用者")
    String name,
    @Size(max = 1000)
    @Schema(description = "權限描述", example = "允許讀取使用者資料")
    String description,
    @Size(max = 255)
    @Schema(description = "模組名稱", example = "user")
    String module,
    @NotNull
    @Schema(description = "權限狀態", example = "active")
    Status status
) {}
