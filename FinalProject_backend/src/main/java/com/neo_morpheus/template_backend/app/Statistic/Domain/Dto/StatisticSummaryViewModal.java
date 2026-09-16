package com.neo_morpheus.template_backend.app.Statistic.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;

@Schema(description = "本月統計摘要")
public record StatisticSummaryViewModal(
    @Schema(description = "本月收益，已繳費且付款時間落在本月的帳單總金額", example = "120000.00")
    BigDecimal monthlyRevenue,

    @Schema(description = "本月新增學生數，註冊日期落在本月的學生數", example = "12")
    long monthlyNewStudentCount,

    @Schema(description = "本月已繳費數量，已繳費且付款時間落在本月的帳單數", example = "30")
    long monthlyPaidBillCount,

    @Schema(description = "本月尚未繳費數量，建立時間落在本月且狀態為未繳費的帳單數", example = "8")
    long monthlyUnpaidBillCount
) {
}
