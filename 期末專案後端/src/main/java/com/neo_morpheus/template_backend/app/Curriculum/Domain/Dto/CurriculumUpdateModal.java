package com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record CurriculumUpdateModal(
    @NotNull
    UUID templateId,

    @NotNull
    UUID subjectId,

    @NotNull
    UUID teachingMethodId,

    @NotNull
    Integer week,

    @NotNull
    LocalTime startTime,

    @NotNull
    LocalTime endTime,

    @ValidComment
    String comment,

    @NotNull
    UUID teacherId,

    @NotEmpty
    List<UUID> studentIdList
) {
}
