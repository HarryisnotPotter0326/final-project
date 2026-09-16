package com.neo_morpheus.template_backend.app.MasterData.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(description = "Master data view modal")
public record MasterDataViewModal(
    @Schema(description = "ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "Name", example = "Payment Type")
    String name,

    @Schema(description = "Value", example = "PAYMENT_TYPE")
    String value,

    @Schema(description = "Description", nullable = true)
    String description
) {
}
