package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

// TODO: 不包含學費，需自動計算
@Schema(description = "建立帳單請求")
public record BillCreateModal(
    @Schema(description = "學生 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID studentId,

    @Schema(description = "代收款", example = "500.00")
    BigDecimal proxyPayment,

    @Schema(description = "已付訂金", example = "1000.00")
    BigDecimal depositPaid,

    @Schema(description = "額外折扣", example = "200.00")
    BigDecimal addtionalTakeOff,

    @ValidComment
    @Schema(description = "備註", example = "家長先付訂金", nullable = true)
    String comment,

    @Valid
    @Schema(description = "帳單項目")
    List<BillItemModal> billItems
) {}
