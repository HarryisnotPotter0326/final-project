package com.neo_morpheus.template_backend.app.HourlyWage.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import java.util.UUID;

@Schema(description = "老師時薪計算請求；所有欄位皆可選填，未提供視為 None")
public record HourlyWageCalculateModal(
    @Schema(description = "老師 ID（可選）", nullable = true)
    UUID teacherId,

    @Schema(description = "學生 ID 清單（可選）；1 位視為一對一、2 位視為一對二；空 / 缺省 / 3 位以上會跳過基本費計算", nullable = true)
    List<UUID> studentIds,

    @Pattern(regexp = "^(儲備|正式)$", message = "formal 只能是 儲備 或 正式")
    @Schema(description = "儲備或正式（可選）", example = "儲備", nullable = true)
    String formal,

    @Schema(description = "課程 (Subject) ID（可選）", nullable = true)
    UUID subjectId
) {
}
