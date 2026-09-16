package com.neo_morpheus.template_backend.app.Student.Domain.Dto;

import com.neo_morpheus.template_backend.app.Student.Domain.ContactPersonInfo;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidPhoneNumber;
import com.neo_morpheus.template_backend.domain.ContactAddress;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Schema(description = "Student create modal")
public record StudentCreateModal(
    @ValidEntityName
    @Size(max = 25)
    @Schema(description = "Name", example = "王小明")
    String name,

    @NotNull
    @Schema(description = "Birth date", example = "2012-03-15")
    LocalDate birthDate,

    @Schema(description = "School ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID schoolId,

    @Schema(description = "Grade ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID gradeId,

    @Schema(description = "Department ID, default department will be used when null", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID deptId,

    @Schema(description = "Whether the student will continue classes", example = "true", nullable = true)
    Boolean continuing,

    @Schema(description = "Tuition fee version ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID tuitionFeeVersionId,

    @ValidPhoneNumber
    @Schema(description = "Phone number", example = "0912345678", nullable = true)
    String phoneNumber,

    @Valid
    @Schema(description = "Address", nullable = true)
    ContactAddress address,

    @Valid
    @Schema(description = "Contact person infos", nullable = true)
    List<ContactPersonInfo> contactPersonInfos,

    @ValidComment
    @Schema(description = "Comment", nullable = true)
    String comment
) {
}
