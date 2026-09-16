package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Schema(description = "帳單退費可選課堂資料")
public record BillRefundOptionsViewModal(
    @Schema(description = "帳單 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID billId,

    @Schema(description = "學生 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID studentId,

    @Schema(description = "學生姓名", example = "王小明", nullable = true)
    String studentName,

    @Schema(description = "帳單狀態", example = "已繳費")
    Bill.BillStatus status,

    @Schema(description = "每堂課換算時數", example = "2.00")
    BigDecimal classHours,

    @Schema(description = "帳單項目退費選項")
    List<BillRefundItemOptionViewModal> items
) {
    @Schema(description = "帳單項目退費選項")
    public record BillRefundItemOptionViewModal(
        @Schema(description = "帳單項目 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID billItemId,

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

        @Schema(description = "原購買堂數", example = "8")
        Integer purchasedClasses,

        @Schema(description = "原購買時數", example = "16.00")
        BigDecimal purchasedHours,

        @Schema(description = "依 FIFO 回推後此 bill item 已消耗時數", example = "10.00")
        BigDecimal consumedHours,

        @Schema(description = "此 bill item 已退費堂數", example = "1")
        Integer refundedClasses,

        @Schema(description = "此 bill item 已退費時數", example = "1.50")
        BigDecimal refundedHours,

        @Schema(description = "扣除已消耗與已退費後此 bill item 剩餘時數", example = "4.50")
        BigDecimal remainingHours,

        @Schema(description = "扣除已消耗與已退費後此 bill item 可退堂數，供前端限制 count", example = "3")
        Integer refundableClasses
    ) {}
}
