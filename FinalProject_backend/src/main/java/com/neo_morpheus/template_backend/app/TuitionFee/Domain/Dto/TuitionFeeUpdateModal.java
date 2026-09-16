package com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Schema(description = "更新學費設定請求")
public record TuitionFeeUpdateModal(
    @DecimalMin(value = "0.00")
    @Schema(description = "費用", example = "3200.00")
    BigDecimal fee,

    @ValidComment
    @Schema(description = "備註", example = "更新後的學費設定", nullable = true)
    String comment,

    @Schema(description = "同組 teacher level 學費更新清單；可一次更新個別指導與專業指導", nullable = true)
    @Valid
    List<TeacherLevelFeeUpdateModal> teacherLevelFees
) {

    public record TeacherLevelFeeUpdateModal(
        @NotNull
        @Schema(description = "教師級別 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID teacherLevelId,

        @NotNull
        @DecimalMin(value = "0.00")
        @Schema(description = "費用", example = "3200.00")
        BigDecimal fee,

        @ValidComment
        @Schema(description = "備註", example = "更新後的學費設定", nullable = true)
        String comment
    ) {
    }
}
