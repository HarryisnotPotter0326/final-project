package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

@Schema(description = "帳單項目請求")
public record BillItemModal(
    @Schema(description = "科目 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID subjectId,

    @Schema(description = "授課方式 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID teachingMethodId,

    @Schema(description = "每週堂數 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID numbersOfWeekId,

    @Schema(description = "老師級別: Map<String(Teacher_level.id), int(count)>", example = "{\"550e8400-e29b-41d4-a716-446655440000\":2}")
    Map<UUID, Integer> teacherLevel,

    @Schema(description = "堂數", example = "8")
    Integer numberOfClassesId,

    @Schema(description = "學費", example = "3200.00")
    BigDecimal tuitionFee,

    @Schema(description = "教材/補充費", example = "300.00")
    BigDecimal supplementFee
) {}
