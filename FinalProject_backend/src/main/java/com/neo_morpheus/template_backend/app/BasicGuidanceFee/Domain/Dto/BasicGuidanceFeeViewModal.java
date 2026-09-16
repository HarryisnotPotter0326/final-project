package com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Schema(description = "基本指導費用檢視資料")
public record BasicGuidanceFeeViewModal(
    @Schema(description = "ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "儲備或正式", example = "儲備")
    String formal,

    @Schema(description = "教師等級 ID")
    UUID teacherLevelId,

    @Schema(description = "教學方式 ID")
    UUID teachingMethodId,

    @Schema(description = "年級 ID 清單")
    List<UUID> grades,

    @Schema(description = "費用", example = "2500")
    BigDecimal fee
) {
}
