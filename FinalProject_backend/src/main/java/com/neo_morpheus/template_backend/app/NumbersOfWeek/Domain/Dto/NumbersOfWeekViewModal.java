package com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "周回數資料")
public record NumbersOfWeekViewModal(
    @Schema(description = "ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "周回數名稱", example = "第 1 週")
    String name,

    @Schema(description = "備註", nullable = true)
    String comment
) {
}
