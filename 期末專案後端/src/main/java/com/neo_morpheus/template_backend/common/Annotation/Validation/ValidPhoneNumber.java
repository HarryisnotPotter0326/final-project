package com.neo_morpheus.template_backend.common.Annotation.Validation;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;
import java.lang.annotation.ElementType;
import java.lang.annotation.RetentionPolicy;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@NotBlank
@Documented
@Size(max = 20)
@Constraint(validatedBy = {})
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE})
@Pattern(
    regexp = "^(?:09\\d{2}-?\\d{3}-?\\d{3}|0(?:[247]-?\\d{4}-?\\d{4}|[3568]-?\\d{3}-?\\d{4}))$",
    message = "電話號碼不符合規則。"
)
public @interface ValidPhoneNumber {
    String message() default "電話號碼不符合規則。";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
