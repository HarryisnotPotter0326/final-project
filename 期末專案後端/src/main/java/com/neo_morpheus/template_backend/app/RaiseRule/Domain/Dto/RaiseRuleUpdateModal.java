package com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "加薪規則更新資料；條件欄位皆可選填，未填視為「不限」（None）")
public record RaiseRuleUpdateModal(
    @Schema(description = "老師 ID（可選）", nullable = true)
    UUID teacherId,

    @Schema(description = "學生 ID（可選）", nullable = true)
    UUID studentId,

    @Pattern(regexp = "^(儲備|正式)$", message = "formal 只能是 儲備 或 正式")
    @Schema(description = "儲備或正式（可選）", example = "儲備", nullable = true)
    String formal,

    @Schema(description = "老師等級 ID（可選）", nullable = true)
    UUID teacherLevelId,

    @Schema(description = "課程 (Subject) ID（可選）", nullable = true)
    UUID subjectId,

    @NotNull(message = "amount must not be null")
    @Schema(description = "加薪金額", example = "10")
    BigDecimal amount
) {
}
