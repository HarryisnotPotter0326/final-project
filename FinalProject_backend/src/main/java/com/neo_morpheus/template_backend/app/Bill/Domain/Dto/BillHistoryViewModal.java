package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Schema(description = "學生帳單歷史資料")
public record BillHistoryViewModal(
    @Schema(description = "帳單 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "歷史版本", example = "3")
    Integer version,

    @Schema(description = "建立時間", example = "2026-03-17T10:30:00")
    LocalDateTime createdAt,

    @Schema(description = "總費用", example = "12800.00")
    BigDecimal totalFee,

    @Schema(description = "備註", example = "三月帳單", nullable = true)
    String comment
) {
}
