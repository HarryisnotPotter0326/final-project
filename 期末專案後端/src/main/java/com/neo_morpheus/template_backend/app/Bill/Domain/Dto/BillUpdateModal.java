package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Schema(description = "更新帳單請求")
public record BillUpdateModal(
    @Schema(description = "學生 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID studentId,

    @Schema(description = "代收款", example = "500.00")
    BigDecimal proxyPayment,

    @Schema(description = "已付訂金", example = "1000.00")
    BigDecimal depositPaid,

    @Schema(description = "額外折扣", example = "200.00")
    BigDecimal addtionalTakeOff,

    @Schema(description = "帳單狀態", example = "未繳費", nullable = true)
    Bill.BillStatus status,

    @Schema(description = "是否已通知家長", example = "false", nullable = true)
    Boolean parentNotified,

    @ValidComment
    @Schema(description = "備註", example = "更新備註", nullable = true)
    String comment,

    @Valid
    @Schema(description = "帳單項目")
    List<BillItemModal> billItems
) {}
