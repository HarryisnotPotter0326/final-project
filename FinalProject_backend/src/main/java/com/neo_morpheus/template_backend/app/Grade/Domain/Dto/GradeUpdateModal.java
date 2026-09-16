package com.neo_morpheus.template_backend.app.Grade.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@Schema(description = "更新年級請求")
public record GradeUpdateModal(
    @ValidEntityName
    @Schema(description = "年級名稱", example = "國二")
    String name,

    @ValidComment
    @Schema(description = "備註", example = "段考班", nullable = true)
    String comment,

    @NotNull
    @Positive
    @Schema(description = "升級排序", example = "8")
    Integer order
) {
}
