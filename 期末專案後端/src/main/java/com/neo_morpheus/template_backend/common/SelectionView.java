package com.neo_morpheus.template_backend.common;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "下拉選單項目")
public record SelectionView(
    @Schema(description = "選項鍵值", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID key,
    @Schema(description = "選項顯示文字", example = "管理員")
    String value
) {}
