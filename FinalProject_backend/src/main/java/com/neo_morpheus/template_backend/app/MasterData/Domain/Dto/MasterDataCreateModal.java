package com.neo_morpheus.template_backend.app.MasterData.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Master data create modal")
public record MasterDataCreateModal(
    @ValidEntityName
    @Schema(description = "Name", example = "Payment Type")
    String name,

    @Schema(description = "Value", example = "PAYMENT_TYPE")
    String value,

    @ValidComment
    @Schema(description = "Description", example = "Used for bill form dropdown", nullable = true)
    String description
) {
}
