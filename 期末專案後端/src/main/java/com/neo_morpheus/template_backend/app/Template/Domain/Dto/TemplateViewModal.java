package com.neo_morpheus.template_backend.app.Template.Domain.Dto;

import java.time.LocalDate;
import java.util.UUID;

public record TemplateViewModal(
    UUID id,
    String name,
    UUID deptId,
    LocalDate startDate,
    LocalDate endDate,
    String comment
) {
}
