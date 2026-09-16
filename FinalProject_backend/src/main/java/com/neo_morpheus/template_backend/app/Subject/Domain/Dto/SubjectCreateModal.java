package com.neo_morpheus.template_backend.app.Subject.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "建立科目請求")
public record SubjectCreateModal(
    @ValidEntityName
    @Schema(description = "科目名稱", example = "數學")
    String name,

    @ValidComment
    @Schema(description = "備註", example = "升學班", nullable = true)
    String comment
) {
}
