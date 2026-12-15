package com.neo_morpheus.template_backend.app.Dept.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;
import java.util.UUID;
import com.neo_morpheus.template_backend.domain.Status;

@Schema(description = "部門資料")
public record DeptViewModal(
    @Schema(description = "部門 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,
    @Schema(description = "部門名稱", example = "教務處")
    String name,
    @Schema(description = "部門狀態", example = "active")
    Status status,
    @Schema(description = "備註", example = "負責課程規劃")
    String comment,
    @Schema(description = "建立時間", example = "2026-03-22T10:30:00")
    LocalDateTime createdAt,
    @Schema(description = "建立者名稱", example = "王小明")
    String createdBy,
    @Schema(description = "更新時間", example = "2026-03-22T10:30:00")
    LocalDateTime updatedAt,
    @Schema(description = "更新者名稱", example = "陳小華")
    String updatedBy
) {}
