package com.neo_morpheus.template_backend.app.School.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "更新學校請求")
public record SchoolUpdateModal(
    @NotBlank
    @Size(max = 25)
    @Schema(description = "學校名稱", example = "新北第一中學")
    String name,
    @Size(max = 50)
    @Schema(description = "學校地址", example = "新北市板橋區文化路一段 1 號")
    String address,
    @Size(max = 1000)
    @Schema(description = "備註", example = "校本部")
    String comment
) {}
