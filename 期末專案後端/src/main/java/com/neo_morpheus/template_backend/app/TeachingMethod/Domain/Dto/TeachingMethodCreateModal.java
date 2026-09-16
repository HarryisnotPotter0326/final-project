package com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "建立教學方式請求")
public record TeachingMethodCreateModal(
    @ValidEntityName
    @Schema(description = "教學方式名稱", example = "一對一")
    String name,

    @ValidComment
    @Schema(description = "備註", example = "高強度客製課程", nullable = true)
    String comment
) {
}
