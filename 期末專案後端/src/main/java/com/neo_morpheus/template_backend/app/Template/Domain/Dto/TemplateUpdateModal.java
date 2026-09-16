package com.neo_morpheus.template_backend.app.Template.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record TemplateUpdateModal(
    @ValidEntityName
    String name,

    @NotNull
    LocalDate startDate,

    @NotNull
    LocalDate endDate,

    @ValidComment
    String comment
) {
}
