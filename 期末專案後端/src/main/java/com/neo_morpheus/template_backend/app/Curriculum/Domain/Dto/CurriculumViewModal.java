package com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto;

import com.neo_morpheus.template_backend.common.IdNameView;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record CurriculumViewModal(
    UUID id,
    IdNameView template,
    IdNameView subject,
    IdNameView teachingMethod,
    Integer week,
    LocalTime startTime,
    LocalTime endTime,
    String comment,
    IdNameView teacher,
    List<IdNameView> students
) {
}
