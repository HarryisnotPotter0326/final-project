package com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

public record TutorDutyUpdateModal(
    UUID templateId,
    UUID tutorCurriculumId,

    @NotNull
    UUID teacherId,

    @NotNull
    LocalDate date,

    @NotNull
    LocalTime startTime,

    @NotNull
    LocalTime endTime,

    @ValidComment
    String comment
) {
}
