package com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "更新教學方式請求")
public record TeachingMethodUpdateModal(
    @ValidEntityName
    @Schema(description = "教學方式名稱", example = "團體班")
    String name,

    @ValidComment
    @Schema(description = "備註", example = "最多 10 人", nullable = true)
    String comment
) {
}
