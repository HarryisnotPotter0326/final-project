package com.neo_morpheus.template_backend.app.User.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import com.neo_morpheus.template_backend.domain.UserStatus;

@Schema(description = "使用者資料")
public record UserViewModal(
    @Schema(description = "使用者 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,
    @Schema(description = "姓名", example = "王小明")
    String name,
    @Schema(description = "帳號", example = "ming.wang")
    String account,
    @Schema(description = "密碼", example = "P@ssw0rd123")
    String password,
    @Schema(description = "建立時間", example = "2026-02-13T16:30:00", nullable = true)
    LocalDateTime createdAt,
    @Schema(description = "最後登入時間", example = "2026-02-13T16:30:00", nullable = true)
    LocalDateTime lastLoginAt,
    @Schema(description = "最後登入失敗時間", example = "2026-02-13T16:10:00", nullable = true)
    LocalDateTime lastFailedLoginAt,
    @Schema(description = "使用者狀態", example = "active")
    UserStatus status,
    @Schema(description = "當前角色 ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID currentRoleId,
    @Schema(description = "角色 ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID roleId,
    @Schema(description = "部門 ID 清單", example = "[\"550e8400-e29b-41d4-a716-446655440000\"]")
    List<UUID> deptIds,
    @Schema(description = "備註", example = "高一導師", nullable = true)
    String comment
) {}
