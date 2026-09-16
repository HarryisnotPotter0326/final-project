package com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.Map;
import java.util.UUID;

@Schema(description = "教師級別組合資料")
public record TeacherLevelCombinationViewModal(
    @Schema(description = "組合標籤", example = "個別指導 x 2, 專業指導 x 1")
    String key,

    @Schema(description = "組合內容: Map<String(Teacher_level.id), int(count)>", example = "{\"2d3dbf60-419d-4052-95b5-53232c77a6d2\":2,\"12e3a8b7-6a5c-411d-b20a-e9f29478f868\":1}")
    Map<UUID, Integer> value
) {
}
