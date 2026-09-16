package com.neo_morpheus.template_backend.app.Template.Domain.Dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record TemplateGenerateCoursesModal(
    @NotNull LocalDate startDate,
    @NotNull LocalDate endDate
) {
}
