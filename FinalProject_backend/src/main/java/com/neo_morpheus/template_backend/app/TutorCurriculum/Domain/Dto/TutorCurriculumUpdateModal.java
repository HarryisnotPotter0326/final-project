package com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import jakarta.validation.constraints.NotNull;
import java.time.LocalTime;
import java.util.UUID;

public record TutorCurriculumUpdateModal(
    @NotNull
    UUID templateId,

    @NotNull
    UUID teacherId,

    @NotNull
    Integer week,

    @NotNull
    LocalTime startTime,

    @NotNull
    LocalTime endTime,

    @ValidComment
    String comment
) {
}
