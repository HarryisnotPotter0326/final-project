package com.neo_morpheus.template_backend.app.Group.Domain.Dto;

import com.neo_morpheus.template_backend.domain.Status;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "建立群組請求")
public record GroupCreateModal(
    @NotBlank
    @Size(max = 255)
    @Schema(description = "群組名稱", example = "系統管理")
    String name,
    @NotNull
    @Schema(description = "群組狀態", example = "active")
    Status status,
    @Size(max = 1000)
    @Schema(description = "備註", example = "系統核心權限群組")
    String comment
) {}
