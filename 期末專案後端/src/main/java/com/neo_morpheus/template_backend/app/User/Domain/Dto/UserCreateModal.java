package com.neo_morpheus.template_backend.app.User.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "建立使用者請求")
public record UserCreateModal(
    @NotBlank
    @Size(max = 255)
    @Schema(description = "姓名", example = "王小明")
    String name,
    @NotBlank
    @Size(max = 255)
    @Schema(description = "帳號", example = "ming.wang")
    String account,
    @NotBlank
    @Size(max = 255)
    @Schema(description = "密碼", example = "P@ssw0rd123")
    String password,
    @Size(max = 1000)
    @Schema(description = "備註", example = "高一導師")
    String comment,
    @NotNull
    @Schema(description = "當前角色 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID roleId,
    @NotEmpty
    @Schema(description = "所屬部門 ID 清單", example = "[\"550e8400-e29b-41d4-a716-446655440000\"]")
    List<UUID> deptIds
    
) {}
