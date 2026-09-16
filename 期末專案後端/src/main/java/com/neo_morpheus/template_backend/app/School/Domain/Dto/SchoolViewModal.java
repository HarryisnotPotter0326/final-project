package com.neo_morpheus.template_backend.app.School.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "學校資料")
public record SchoolViewModal(
    @Schema(description = "學校 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,
    @Schema(description = "學校名稱", example = "新北第一中學")
    String name,
    @Schema(description = "學校地址", example = "新北市板橋區文化路一段 1 號")
    String address,
    @Schema(description = "備註", example = "校本部")
    String comment
) {}
