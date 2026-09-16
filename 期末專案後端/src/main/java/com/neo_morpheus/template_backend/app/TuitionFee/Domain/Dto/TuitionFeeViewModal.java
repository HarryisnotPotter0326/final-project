package com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Schema(description = "學費設定資料")
public record TuitionFeeViewModal(
    @Schema(description = "學費設定 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "學費版本 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID versionId,

    @Schema(description = "學費版本名稱", example = "2027 新制", nullable = true)
    String versionName,

    @Schema(description = "年級 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID gradeId,

    @Schema(description = "年級名稱", example = "國二", nullable = true)
    String gradeName,

    @Schema(description = "教學方式 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID teachingMethodId,

    @Schema(description = "教學方式名稱", example = "一對一", nullable = true)
    String teachingMethodName,

    @Schema(description = "教師級別 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID teacherLevelId,

    @Schema(description = "教師級別名稱", example = "正式", nullable = true)
    String teacherLevelName,

    @Schema(description = "費用", example = "3200.00")
    BigDecimal fee,

    @Schema(description = "備註", example = "國二一對一預設費用", nullable = true)
    String comment,

    @Schema(description = "建立時間", example = "2026-03-16T10:00:00", nullable = true)
    LocalDateTime createdAt,

    @Schema(description = "更新時間", example = "2026-03-16T10:30:00", nullable = true)
    LocalDateTime updatedAt
) {
}
