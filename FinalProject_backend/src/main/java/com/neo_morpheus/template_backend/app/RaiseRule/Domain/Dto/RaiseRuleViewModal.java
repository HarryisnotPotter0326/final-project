package com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.util.UUID;

@Schema(description = "加薪規則檢視資料")
public record RaiseRuleViewModal(
    @Schema(description = "ID")
    UUID id,

    @Schema(description = "老師 ID（null 表示不限）", nullable = true)
    UUID teacherId,

    @Schema(description = "老師姓名（null 表示不限或找不到對應資料）", nullable = true)
    String teacherName,

    @Schema(description = "學生 ID（null 表示不限）", nullable = true)
    UUID studentId,

    @Schema(description = "學生姓名（null 表示不限或找不到對應資料）", nullable = true)
    String studentName,

    @Schema(description = "儲備或正式（null 表示不限）", nullable = true)
    String formal,

    @Schema(description = "老師等級 ID（null 表示不限）", nullable = true)
    UUID teacherLevelId,

    @Schema(description = "老師等級名稱（null 表示不限或找不到對應資料）", nullable = true)
    String teacherLevelName,

    @Schema(description = "課程 (Subject) ID（null 表示不限）", nullable = true)
    UUID subjectId,

    @Schema(description = "課程名稱（null 表示不限或找不到對應資料）", nullable = true)
    String subjectName,

    @Schema(description = "加薪金額", example = "10")
    BigDecimal amount
) {
}
