package com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

public record TutorDutyViewModal(
    UUID id,
    UUID templateId,
    UUID tutorCurriculumId,
    UUID teacherId,
    String teacherName,
    LocalDate date,
    LocalTime startTime,
    LocalTime endTime,
    String comment
) {
}
