package com.neo_morpheus.template_backend.app.Auth.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "重設密碼請求")
public record AuthPasswordChangeRequest(
    @NotBlank
    @Size(max = 64)
    @Schema(description = "重設密碼驗證碼", example = "123456")
    String code,
    @NotBlank
    @Size(min = 8, max = 255)
    @Schema(description = "新密碼", example = "N3wP@ssw0rd")
    String password
) {}
