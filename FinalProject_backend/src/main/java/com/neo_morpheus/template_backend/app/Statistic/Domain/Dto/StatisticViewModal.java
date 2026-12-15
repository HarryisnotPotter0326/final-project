package com.neo_morpheus.template_backend.app.Statistic.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "統計儀表板資料")
public record StatisticViewModal(
    @Schema(description = "折線圖起始年月，格式 yyyy-MM", example = "2025-07")
    String rangeStart,

    @Schema(description = "折線圖結束年月，格式 yyyy-MM", example = "2026-06")
    String rangeEnd,

    @Schema(description = "本月摘要")
    StatisticSummaryViewModal summary,

    @Schema(description = "近 12 個月每月底累積學生數折線圖資料")
    List<StatisticMonthlyCountViewModal> monthlyStudentCounts,

    @Schema(description = "近 12 個月每月收入折線圖資料")
    List<StatisticMonthlyRevenueViewModal> monthlyRevenues
) {
}
