package com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

public record TutorDutyAttendanceBatchUpdateModal(
    @NotNull
    UUID tutorId,

    @NotEmpty
    List<@Valid TutorDutyAttendanceUpdateItemModal> updates
) {
}
