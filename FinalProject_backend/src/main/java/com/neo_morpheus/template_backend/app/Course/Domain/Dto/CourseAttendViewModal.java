package com.neo_morpheus.template_backend.app.Course.Domain.Dto;

import com.neo_morpheus.template_backend.common.AttendanceStatus;
import com.neo_morpheus.template_backend.common.AttendanceType;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record CourseAttendViewModal(
    UUID id,
    AttendanceType role,
    LocalDateTime date,
    UUID personId,
    String personName,
    UUID gradeId,
    AttendanceStatus attendStatus,
    BigDecimal attendHours,
    BigDecimal registeredHours,
    Boolean isRegistered
) {
}
