package com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "建立學費設定請求")
public record TuitionFeeCreateModal(
    @NotNull
    @Schema(description = "學費版本 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID versionId,

    @NotNull
    @Schema(description = "年級 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID gradeId,

    @NotNull
    @Schema(description = "教學方式 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID teachingMethodId,

    @NotNull
    @Schema(description = "教師級別 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID teacherLevelId,

    @NotNull
    @DecimalMin(value = "0.00")
    @Schema(description = "費用", example = "3200.00")
    BigDecimal fee,

    @ValidComment
    @Schema(description = "備註", example = "國二一對一預設費用", nullable = true)
    String comment
) {
}
