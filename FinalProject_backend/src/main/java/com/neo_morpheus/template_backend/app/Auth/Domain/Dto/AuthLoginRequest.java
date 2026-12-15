package com.neo_morpheus.template_backend.app.Auth.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "登入請求")
public record AuthLoginRequest(
    @NotBlank
    @Size(max = 255)
    @Schema(description = "登入帳號", example = "admin")
    String account,
    @NotBlank
    @Size(max = 255)
    @Schema(description = "登入密碼", example = "P@ssw0rd123")
    String password,
    @Size(max = 10)
    @Schema(description = "驗證碼內容；app.auth.captcha-enabled=true 時必填", example = "8K3A", nullable = true)
    String captchaCode,
    @Size(max = 64)
    @Schema(description = "驗證碼工作階段 ID；app.auth.captcha-enabled=true 時必填", example = "e6a1f348-0424-4236-a4f6-4cfe2284f3df", nullable = true)
    String sessionId
) {}
