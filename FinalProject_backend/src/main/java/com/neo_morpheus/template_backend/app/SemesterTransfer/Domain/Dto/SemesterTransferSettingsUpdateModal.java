package com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto;

import jakarta.validation.constraints.NotBlank;

public record SemesterTransferSettingsUpdateModal(
    @NotBlank(message = "請設定自動轉換日期與時間")
    String autoTriggerValue
) {
}
