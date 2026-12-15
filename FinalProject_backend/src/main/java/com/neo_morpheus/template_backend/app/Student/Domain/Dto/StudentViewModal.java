package com.neo_morpheus.template_backend.app.Student.Domain.Dto;

import com.neo_morpheus.template_backend.app.Student.Domain.ContactPersonInfo;
import com.neo_morpheus.template_backend.domain.ContactAddress;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Schema(description = "Student view modal")
public record StudentViewModal(
    @Schema(description = "ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID id,

    @Schema(description = "Name", example = "王小明")
    String name,

    @Schema(description = "Birth date", example = "2012-03-15")
    LocalDate birthDate,

    @Schema(description = "School ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID schoolId,

    @Schema(description = "Grade ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID gradeId,

    @Schema(description = "Department ID", example = "550e8400-e29b-41d4-a716-446655440000")
    UUID deptId,

    @Schema(description = "Whether the student will continue classes", example = "true")
    Boolean continuing,

    @Schema(description = "Tuition fee version ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID tuitionFeeVersionId,

    @Schema(description = "Register date", example = "2026-03-01", nullable = true)
    LocalDate registerDate,

    @Schema(description = "Remaining class hours", example = "18.00", nullable = true)
    BigDecimal remainingClasses,

    @Schema(description = "Other fee", example = "1500.00", nullable = true)
    BigDecimal otherFee,

    @Schema(description = "Phone number", example = "0912345678", nullable = true)
    String phoneNumber,

    @Schema(description = "Address", nullable = true)
    ContactAddress address,

    @Schema(description = "Contact person infos", nullable = true)
    List<ContactPersonInfo> contactPersonInfos,

    @Schema(description = "Comment", nullable = true)
    String comment
) {
}
