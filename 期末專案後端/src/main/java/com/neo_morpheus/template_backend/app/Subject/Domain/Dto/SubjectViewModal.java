package com.neo_morpheus.template_backend.app.Subject.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "科目資料")
public record SubjectViewModal(
    @Schema(description = "ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "科目名稱", example = "數學")
    String name,

    @Schema(description = "備註", nullable = true)
    String comment
) {
}
