package com.neo_morpheus.template_backend.app.User.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "管理端重設密碼請求")
public record UserResetPasswordModal(
    @Schema(description = "舊密碼", example = "0ldP@ssw0rd")
    String oldPassword,
    @Schema(description = "新密碼", example = "N3wP@ssw0rd")
    String newPassword
) {
    
}
