package com.neo_morpheus.template_backend.app.Course.Domain.Dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public record CourseSplitModal(
    @NotEmpty
    List<@Valid SubCourseModal> subCourses
) {
    public record SubCourseModal(
        @NotNull
        LocalDate date,

        @NotNull
        LocalTime startTime,

        @NotNull
        LocalTime endTime
    ) {}
}
