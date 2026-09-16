package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;

@Schema(description = "學費計算結果")
public record BillTuitionFeeViewModal(
    @Schema(description = "學費", example = "14500.00")
    BigDecimal tuitionFee,

    @Schema(description = "教材/補充費", example = "400.00")
    BigDecimal supplementFee
) {
}
