package com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "教師級別資料")
public record TeacherLevelViewModal(
    @Schema(description = "ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "教師級別名稱", example = "正專")
    String name,

    @Schema(description = "備註", nullable = true)
    String comment
) {
}
