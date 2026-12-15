package com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto;

import com.neo_morpheus.template_backend.common.IdNameView;
import java.time.LocalTime;
import java.util.UUID;

public record TutorCurriculumViewModal(
    UUID id,
    IdNameView template,
    IdNameView teacher,
    Integer week,
    LocalTime startTime,
    LocalTime endTime,
    String comment
) {
}
