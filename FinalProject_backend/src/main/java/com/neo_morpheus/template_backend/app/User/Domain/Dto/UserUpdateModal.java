package com.neo_morpheus.template_backend.app.User.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import com.neo_morpheus.template_backend.domain.UserStatus;

@Schema(description = "更新使用者請求")
public record UserUpdateModal(
    @NotBlank
    @Size(max = 255)
    @Schema(description = "姓名", example = "王小明")
    String name,
    @NotNull
    @Schema(description = "使用者狀態", example = "active")
    UserStatus status,
    @Size(max = 255)
    @Schema(description = "新密碼；留空代表不變更", example = "P@ssw0rd123", nullable = true)
    String password,
    @NotNull
    @Schema(description = "當前角色 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID roleId,
    @NotEmpty
    @Schema(description = "所屬部門 ID 清單", example = "[\"550e8400-e29b-41d4-a716-446655440000\"]")
    List<UUID> deptIds,
    @Size(max = 1000)
    @Schema(description = "備註", example = "高一導師")
    String comment
) {}
