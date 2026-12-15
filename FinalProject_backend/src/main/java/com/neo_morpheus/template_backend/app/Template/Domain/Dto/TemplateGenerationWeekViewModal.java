package com.neo_morpheus.template_backend.app.Template.Domain.Dto;

import java.time.LocalDate;

public record TemplateGenerationWeekViewModal(
    int weekNumber,
    LocalDate startDate,
    LocalDate endDate,
    long expectedCourseCount,
    long generatedCourseCount,
    String status
) {
}
