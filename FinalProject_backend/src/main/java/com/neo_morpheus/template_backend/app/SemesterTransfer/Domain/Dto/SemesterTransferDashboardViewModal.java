package com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Schema(description = "學年轉換管理頁資料")
public record SemesterTransferDashboardViewModal(
    Integer currentYear,
    String autoTriggerValue,
    LocalDateTime nextAutoTriggerAt,
    Boolean executedThisYear,
    Integer affectedStudentCount,
    List<GradeTransferRuleViewModal> gradeTransferRules,
    List<SemesterTransferTriggerViewModal> histories
) {
    public record GradeTransferRuleViewModal(
        UUID currentGradeId,
        String currentGradeName,
        UUID nextGradeId,
        String nextGradeName,
        Integer affectedStudentCount
    ) {
    }
}
