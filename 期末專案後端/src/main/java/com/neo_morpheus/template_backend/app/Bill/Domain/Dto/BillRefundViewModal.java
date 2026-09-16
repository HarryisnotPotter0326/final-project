package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Schema(description = "帳單退費資料")
public record BillRefundViewModal(
    @Schema(description = "退費 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "帳單 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID billId,

    @Schema(description = "學生 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID studentId,

    @Schema(description = "退費總堂數", example = "2")
    Integer refundTotalClasses,

    @Schema(description = "退費總時數", example = "3.00")
    BigDecimal refundTotalHours,

    @Schema(description = "退費總金額", example = "1200.00")
    BigDecimal refundTotalAmount,

    @Schema(description = "退費備註", nullable = true)
    String comment,

    @Schema(description = "退費項目")
    List<BillRefundItemViewModal> items
) {
    @Schema(description = "帳單退費項目資料")
    public record BillRefundItemViewModal(
        @Schema(description = "退費項目 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID id,

        @Schema(description = "帳單項目 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID billItemId,

        @Schema(description = "科目 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID subjectId,

        @Schema(description = "授課方式 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID teachingMethodId,

        @Schema(description = "退費堂數", example = "2")
        Integer refundClasses,

        @Schema(description = "退費時數", example = "3.00")
        BigDecimal refundHours,

        @Schema(description = "退費金額", example = "1200.00")
        BigDecimal refundAmount
    ) {}
}
