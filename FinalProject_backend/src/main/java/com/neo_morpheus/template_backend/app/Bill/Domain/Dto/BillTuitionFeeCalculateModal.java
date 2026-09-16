package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.Map;
import java.util.UUID;

@Schema(description = "學費計算請求")
public record BillTuitionFeeCalculateModal(
    @NotNull
    @Schema(description = "學生 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID studentId,

    @NotNull
    @Schema(description = "授課方式 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID teachingMethodId,

    @NotNull
    @Schema(description = "每週回數 ID", example = "5002df07-efdf-46f0-8ad4-f63d17f7f20f")
    UUID numbersOfWeekId,

    @NotNull
    @Schema(description = "老師級別: Map<String(Teacher_level.id), int(count)>", example = "{\"2d3dbf60-419d-4052-95b5-53232c77a6d2\":2}")
    Map<UUID, Integer> teacherLevel,

    @NotNull
    @Positive
    @Schema(description = "總堂數", example = "24")
    Integer numberOfClasses
) {
}
