package com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

@Schema(description = "更新學費版本請求")
public record TuitionFeeVersionUpdateModal(
    @ValidEntityName
    @Schema(description = "版本名稱", example = "2027 新制")
    String name,

    @NotNull
    @Schema(description = "生效日期", example = "2026-12-31")
    LocalDate effectiveDate,

    @ValidComment
    @Schema(description = "備註", nullable = true)
    String comment
) {}
