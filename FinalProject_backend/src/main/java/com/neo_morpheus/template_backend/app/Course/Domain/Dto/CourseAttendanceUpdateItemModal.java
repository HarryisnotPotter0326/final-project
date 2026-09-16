package com.neo_morpheus.template_backend.app.Course.Domain.Dto;

import com.neo_morpheus.template_backend.common.AttendanceStatus;
import com.neo_morpheus.template_backend.common.AttendanceType;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.UUID;

public record CourseAttendanceUpdateItemModal(
    @NotNull
    AttendanceType type,

    @NotNull
    UUID personId,

    @NotNull
    AttendanceStatus status,

    @NotNull
    BigDecimal hours
) {
}
