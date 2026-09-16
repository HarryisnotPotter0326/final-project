package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Schema(description = "帳單列表資料")
public record BillListViewModal(
    @Schema(description = "帳單 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "學生 ID", example = "550e8400-e29b-41d4-a716-446655440001")
    UUID studentId,

    @Schema(description = "學生姓名", example = "王小明")
    String studentName,

    @Schema(description = "學生年級名稱", example = "國二")
    String studentGradeName,

    @Schema(description = "計費版本 ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID tuitionFeeVersionId,

    @Schema(description = "科目數量（billItems 數量）", example = "3")
    Integer subjectCount,

    @Schema(description = "帳單項目")
    List<BillListItemViewModal> billItems,

    @Schema(description = "總堂數", example = "24")
    Integer totalNumberOfClasses,

    @Schema(description = "繳費時間", example = "2026-03-05T14:00:00", nullable = true)
    LocalDateTime paymentTime,

    @Schema(description = "繳費期限", example = "2026-03-12T23:59:59")
    LocalDateTime paymentDeadline,

    @Schema(description = "帳單狀態", example = "未繳費")
    Bill.BillStatus status,

    @Schema(description = "是否已通知分部", example = "false")
    Boolean branchNotified,

    @Schema(description = "是否已通知家長", example = "false")
    Boolean parentNotified
) {
    @Schema(description = "帳單列表項目資料")
    public record BillListItemViewModal(
        @Schema(description = "科目名稱", example = "數學")
        String subjectName,

        @Schema(description = "授課方式名稱", example = "一對一")
        String teachingMethodName,

        @Schema(description = "堂數", example = "8")
        Integer numberOfClasses
    ) {}
}
