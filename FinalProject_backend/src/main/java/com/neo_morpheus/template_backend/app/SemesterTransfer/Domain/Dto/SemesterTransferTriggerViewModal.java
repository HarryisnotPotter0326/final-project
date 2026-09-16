package com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto;

import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.SemesterTransferTriggerType;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;

@Schema(description = "Semester transfer trigger result")
public record SemesterTransferTriggerViewModal(
    @Schema(description = "轉換年度", example = "2026")
    Integer transferYear,

    @Schema(description = "觸發方式", example = "MANUAL")
    SemesterTransferTriggerType triggerType,

    @Schema(description = "實際轉換學生數", example = "128")
    Integer transferredStudentCount,

    @Schema(description = "觸發時間")
    LocalDateTime triggeredAt
) {
}
