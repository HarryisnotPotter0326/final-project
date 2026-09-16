package com.neo_morpheus.template_backend.app.Student.Domain;

import com.neo_morpheus.template_backend.common.Annotation.Validation.ValidPhoneNumber;
import jakarta.validation.constraints.Size;

public record ContactPersonInfo(
    @Size(max = 25)
    String name,
    @Size(max = 20)
    String relationship,
    @ValidPhoneNumber
    String phoneNumber
) {
}
