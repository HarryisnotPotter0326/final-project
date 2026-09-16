package com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto;

import com.neo_morpheus.template_backend.common.AttendanceStatus;
import com.neo_morpheus.template_backend.common.AttendanceType;
import java.math.BigDecimal;
import java.util.UUID;

public record TutorDutyAttendViewModal(
    UUID id,
    AttendanceType role,
    UUID personId,
    String personName,
    UUID gradeId,
    AttendanceStatus attendStatus,
    BigDecimal attendHours
) {
}
