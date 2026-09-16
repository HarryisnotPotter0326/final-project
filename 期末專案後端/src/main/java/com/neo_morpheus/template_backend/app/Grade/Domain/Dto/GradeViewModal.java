package com.neo_morpheus.template_backend.app.Grade.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "年級資料")
public record GradeViewModal(
    @Schema(description = "ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "年級名稱", example = "國一")
    String name,

    @Schema(description = "備註", nullable = true)
    String comment,

    @Schema(description = "升級排序", example = "7")
    Integer order
) {
}
