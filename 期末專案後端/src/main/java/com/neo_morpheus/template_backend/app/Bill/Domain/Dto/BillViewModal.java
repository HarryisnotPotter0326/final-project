package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Schema(description = "帳單完整資料")
public record BillViewModal(
    @Schema(description = "帳單 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "學生 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID studentId,

    @Schema(description = "學生姓名", example = "王小明", nullable = true)
    String studentName,

    @Schema(description = "學生年級 ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID studentGradeId,

    @Schema(description = "學生年級名稱", example = "國二", nullable = true)
    String studentGradeName,

    @Schema(description = "計費版本 ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID tuitionFeeVersionId,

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

    @Schema(description = "繳費時間", example = "2026-03-05T14:00:00", nullable = true)
    LocalDateTime paymentTime,

    @Schema(description = "繳費期限", example = "2026-03-12T23:59:59")
    LocalDateTime paymentDeadline,

    @Schema(description = "帳單狀態", example = "未繳費")
    Bill.BillStatus status,

    @Schema(description = "是否已通知分校", example = "false")
    Boolean branchNotified,

    @Schema(description = "是否已通知家長", example = "false")
    Boolean parentNotified,

    @Schema(description = "備註", nullable = true)
    String comment,

    @Schema(description = "帳單項目")
    List<BillItemViewModal> billItems
) {
    @Schema(description = "帳單項目完整資料")
    public record BillItemViewModal(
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
