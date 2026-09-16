package com.neo_morpheus.template_backend.app.Dept.Domain.Dto;

import com.neo_morpheus.template_backend.domain.Status;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "更新部門請求")
public record DeptUpdateModal(
    @NotBlank
    @Size(max = 255)
    @Schema(description = "部門名稱", example = "教務處")
    String name,
    @Schema(description = "部門狀態，未提供時不變更", example = "active", nullable = true)
    Status status,
    @Size(max = 1000)
    @Schema(description = "備註", example = "負責課程規劃")
    String comment
) {}
