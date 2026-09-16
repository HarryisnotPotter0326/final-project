package com.neo_morpheus.template_backend.app.Auth.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "權杖資料")
public record AuthTokenPair(
    @Schema(description = "使用者 ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID userId,
    @Schema(description = "使用者名稱", example = "王小明")
    String name,
    @Schema(description = "存取權杖", example = "eyJhbGciOiJIUzI1NiJ9...")
    String accessToken,
    @Schema(description = "更新權杖", example = "eyJhbGciOiJIUzI1NiJ9...")
    String refreshToken
) {}
