package com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "更新教師級別請求")
public record TeacherLevelUpdateModal(
    @ValidEntityName
    @Schema(description = "教師級別名稱", example = "副專")
    String name,

    @ValidComment
    @Schema(description = "備註", example = "新進老師", nullable = true)
    String comment
) {
}
