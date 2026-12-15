package com.neo_morpheus.template_backend.app.Teacher.Domain.Dto;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidBankAccount;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidComment;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidEntityName;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidNationId;
import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidPhoneNumber;
import com.neo_morpheus.template_backend.domain.ContactAddress;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Schema(description = "建立教師請求")
public record TeacherCreateModel(
    @ValidEntityName
    @Schema(description = "姓名", example = "王小明")
    String name,

    @Schema(description = "教師級別 ID", example = "550e8400-e29b-41d4-a716-446655440000", nullable = true)
    UUID teacherLevelId,

    @ValidNationId
    @Schema(description = "身分證字號", example = "A123456789")
    String nationalId,

    @Size(max = 50)
    @Schema(description = "銀行代碼", example = "822", nullable = true)
    String bankCode,

    @Schema(description = "銀行帳號", example = "123456789012", nullable = true)
    @ValidBankAccount
    String bankAccount,

    @Schema(description = "電話號碼", example = "0912345678", nullable = true)
    @ValidPhoneNumber
    String phone,

    @Valid
    @Schema(description = "聯絡地址", nullable = true)
    ContactAddress contactAddress,

    @Schema(description = "到職日期", example = "2026-02-24", nullable = true)
    LocalDate hireDate,

    @Schema(description = "研修日期", example = "2026-07-01", nullable = true)
    @FutureOrPresent(message = "研修日期不能是過去的日期。")
    LocalDate trainingDate,

    @Email
    @Size(max = 255)
    @Schema(description = "電子郵件", example = "teacher@example.com", nullable = true)
    String email,

    @Schema(description = "代餐費", example = "1200.50", nullable = true)
    BigDecimal mealFee,

    @ValidComment
    @Schema(description = "備註", nullable = true)
    String comment
) {
}
