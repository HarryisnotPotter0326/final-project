package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "帳單統計資料")
public record BillStatViewModal(
    @Schema(description = "尚未繳費數量", example = "10")
    long countOfNotPaid,

    @Schema(description = "即將到期數量，倒數 3 天內", example = "10")
    long countOfExpiredSoon,

    @Schema(description = "已到期數量", example = "2")
    long countOfExpired,

    @Schema(description = "已繳費數量", example = "30")
    long countOfPaid
) {
}
