package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.UUID;

@Schema(description = "建立帳單退費請求")
public record BillRefundCreateModal(
    @Valid
    @NotEmpty
    @Schema(description = "退費項目")
    List<BillRefundItemCreateModal> items,

    @ValidComment
    @Schema(description = "退費備註", nullable = true)
    String comment
) {
    @Schema(description = "建立帳單退費項目請求")
    public record BillRefundItemCreateModal(
        @NotNull
        @Schema(description = "帳單項目 ID", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID billItemId,

        @NotNull
        @Positive
        @Schema(description = "退費堂數", example = "2")
        Integer count
    ) {}
}
