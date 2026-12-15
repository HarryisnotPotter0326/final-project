package com.neo_morpheus.template_backend.domain;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;

@Schema(description = "聯絡地址")
public record ContactAddress(
    @Size(max = 100)
    @Schema(description = "縣市", example = "高雄市", nullable = true)
    String city,

    @Size(max = 100)
    @Schema(description = "區域", example = "楠梓區", nullable = true)
    String district,

    @Size(max = 500)
    @Schema(description = "詳細住址", example = "藍田路2段", nullable = true)
    String detail
) {
}
