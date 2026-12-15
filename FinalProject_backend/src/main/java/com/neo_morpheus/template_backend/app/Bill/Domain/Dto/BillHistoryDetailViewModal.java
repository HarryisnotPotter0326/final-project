package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Schema(description = "帳單歷史完整資料")
public record BillHistoryDetailViewModal(
    @Schema(description = "帳單 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "歷史版本", example = "3")
    Integer version,

    @Schema(description = "學生 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID studentId,

    @Schema(description = "學生姓名", example = "王小明", nullable = true)
    String studentName,

    @Schema(description = "學生年級 ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID studentGradeId,

    @Schema(description = "學生年級名稱", example = "國二", nullable = true)
    String studentGradeName,

    @Schema(description = "代收款", example = "500.00")
    BigDecimal proxyPayment,

    @Schema(description = "已付訂金", example = "1000.00")
    BigDecimal depositPaid,

    @Schema(description = "額外折扣", example = "200.00")
    BigDecimal addtionalTakeOff,

    @Schema(description = "總費用", example = "6800.00")
    BigDecimal totalFee,

    @Schema(description = "總堂數", example = "24", nullable = true)
    Integer totalNumberOfClasses,

    @Schema(description = "備註", nullable = true)
    String comment,

    @Schema(description = "建立時間", example = "2026-03-17T10:30:00")
    LocalDateTime createdAt,

    @Schema(description = "帳單項目")
    List<BillItemHistoryViewModal> billItems
) {
    @Schema(description = "帳單歷史項目完整資料")
    public record BillItemHistoryViewModal(
        @Schema(description = "帳單項目 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID id,

        @Schema(description = "科目 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID subjectId,

        @Schema(description = "科目名稱", example = "數學", nullable = true)
        String subjectName,

        @Schema(description = "授課方式 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID teachingMethodId,

        @Schema(description = "授課方式名稱", example = "一對一", nullable = true)
        String teachingMethodName,

        @Schema(description = "每週堂數 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID numbersOfWeekId,

        @Schema(description = "老師級別: Map<String(Teacher_level.id), int(count)>", example = "{\"550e8400-e29b-41d4-a716-446655440000\":2}")
        Map<UUID, Integer> teacherLevel,

        @Schema(description = "堂數", example = "8")
        Integer numberOfClasses,

        @Schema(description = "學費", example = "3200.00")
        BigDecimal tuitionFee,

        @Schema(description = "教材/補充費", example = "300.00")
        BigDecimal supplementFee
    ) {}
}
