package com.neo_morpheus.template_backend.app.Template.Domain.Dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.UUID;

public record TemplateDuplicateModal(
    @NotNull
    UUID templateId,

    @NotNull
    LocalDate startDate,

    @NotNull
    LocalDate endDate
) {
}
