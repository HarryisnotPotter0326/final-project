package com.neo_morpheus.template_backend.app.Auth.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "驗證碼回應")
public record AuthCaptchaResponse(
    @Schema(description = "驗證碼工作階段 ID", example = "e6a1f348-0424-4236-a4f6-4cfe2284f3df")
    String sessionId,
    @Schema(description = "驗證碼圖片 Base64 字串", example = "data:image/png;base64,iVBORw0KGgoAAA...")
    String imageBase64
) {}
