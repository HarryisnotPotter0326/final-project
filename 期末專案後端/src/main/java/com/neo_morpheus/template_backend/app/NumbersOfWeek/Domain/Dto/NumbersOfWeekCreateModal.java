package com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "建立周回數請求")
public record NumbersOfWeekCreateModal(
    @ValidEntityName
    @Schema(description = "周回數名稱", example = "第 1 週")
    String name,

    @ValidComment
    @Schema(description = "備註", example = "新學期開始", nullable = true)
    String comment
) {
}
