package com.neo_morpheus.template_backend.app.Course.Domain.Dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

public record CourseAttendanceBatchUpdateModal(
    @NotNull
    UUID courseId,

    @NotEmpty
    List<@Valid CourseAttendanceUpdateItemModal> updates
) {
}
