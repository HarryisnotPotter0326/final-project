package com.neo_morpheus.template_backend.app.Statistic.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;

@Schema(description = "月份收益資料點")
public record StatisticMonthlyRevenueViewModal(
    @Schema(description = "西元年", example = "2026")
    int year,

    @Schema(description = "月份，1 到 12", example = "1")
    int month,

    @Schema(description = "年月，格式 yyyy-MM", example = "2026-01")
    String yearMonth,

    @Schema(description = "顯示標籤", example = "2026/01")
    String label,

    @Schema(description = "收益", example = "25000.00")
    BigDecimal revenue
) {
}
