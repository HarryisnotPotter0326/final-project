package com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "建立教師級別請求")
public record TeacherLevelCreateModal(
    @ValidEntityName
    @Schema(description = "教師級別名稱", example = "正專")
    String name,

    @ValidComment
    @Schema(description = "備註", example = "資深帶班", nullable = true)
    String comment
) {
}
