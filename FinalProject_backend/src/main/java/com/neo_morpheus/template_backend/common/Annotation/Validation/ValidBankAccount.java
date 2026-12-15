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
@Size(max = 100)
@Constraint(validatedBy = {})
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Pattern(
    regexp = "^\\d{10,14}$", 
    message = "銀行帳號須為 10 至 14 碼數字。")
public @interface ValidBankAccount {
    String message() default "銀行帳號須為 10 至 14 碼數字。";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
