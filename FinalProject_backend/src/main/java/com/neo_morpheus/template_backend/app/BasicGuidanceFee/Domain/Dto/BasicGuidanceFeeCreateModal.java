package com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Schema(description = "基本指導費用建立資料")
public record BasicGuidanceFeeCreateModal(
    @NotBlank(message = "formal must not be blank")
    @Pattern(regexp = "^(儲備|正式)$", message = "formal 只能是 儲備 或 正式")
    @Schema(description = "儲備或正式", example = "儲備")
    String formal,

    @NotNull(message = "teacherLevelId must not be null")
    @Schema(description = "教師等級 ID")
    UUID teacherLevelId,

    @NotNull(message = "teachingMethodId must not be null")
    @Schema(description = "教學方式 ID")
    UUID teachingMethodId,

    @Schema(description = "年級 ID 清單")
    List<UUID> grades,

    @NotNull(message = "fee must not be null")
    @DecimalMin(value = "0.00", inclusive = true, message = "fee must be greater than or equal to 0")
    @Schema(description = "費用", example = "2500")
    BigDecimal fee
) {
}
