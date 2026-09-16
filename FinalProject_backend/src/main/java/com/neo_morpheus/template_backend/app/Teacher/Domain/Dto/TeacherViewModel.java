package com.neo_morpheus.template_backend.app.Teacher.Domain.Dto;

import com.neo_morpheus.template_backend.domain.ContactAddress;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Schema(description = "Teacher view model")
public record TeacherViewModel(
    @Schema(description = "Teacher ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "Teacher name", example = "王小明")
    String name,

    @Schema(description = "Teacher level name", example = "資深教師", nullable = true)
    String teacherLevelName,

    @Schema(description = "National ID", example = "A123456789")
    String nationalId,

    @Schema(description = "Bank code", example = "822", nullable = true)
    String bankCode,

    @Schema(description = "Bank account", example = "123456789012", nullable = true)
    String bankAccount,

    @Schema(description = "Phone", example = "0912345678", nullable = true)
    String phone,

    @Schema(description = "Contact address", nullable = true)
    ContactAddress contactAddress,

    @Schema(description = "Hire date", example = "2026-02-24", nullable = true)
    LocalDate hireDate,

    @Schema(description = "Training date", example = "2026-07-01", nullable = true)
    LocalDate trainingDate,

    @Schema(description = "Email", example = "teacher@example.com", nullable = true)
    String email,

    @Schema(description = "Meal fee", example = "1200.50", nullable = true)
    BigDecimal mealFee,

    @Schema(description = "Comment", nullable = true)
    String comment
) {
}
