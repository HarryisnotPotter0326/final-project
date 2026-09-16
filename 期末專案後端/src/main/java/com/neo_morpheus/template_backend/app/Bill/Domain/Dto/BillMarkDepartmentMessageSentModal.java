package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;
import java.util.UUID;

@Schema(description = "批次標記部門訊息已發送請求")
public record BillMarkDepartmentMessageSentModal(
    @NotEmpty
    @Schema(description = "帳單 ID 清單", example = "[\"550e8400-e29b-41d4-a716-446655440000\"]")
    List<UUID> idList
) {}
