package com.neo_morpheus.template_backend.common.Annotation.Validation;

import java.lang.annotation.Documented;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;

@NotBlank
@Documented
@Size(max = 50)
@Constraint(validatedBy = {})
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE})
@Pattern(
    regexp = "^[A-Z](?:[12]\\d{8}|[89]\\d{8}|[A-D]\\d{8})$",
    message = "身分證字號/居留證字號格式不正確。"
)
public @interface ValidNationId {
    String message() default "身分證字號/居留證字號格式不正確。";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
