package com.neo_morpheus.template_backend.common.Annotation.Validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@NotBlank
@Documented
@Size(max = 255)
@Constraint(validatedBy = {})
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Pattern(
    regexp = "^[\\p{L}\\p{N}](?:[\\p{L}\\p{N}\\s._()\\-]{0,253}[\\p{L}\\p{N}])?$",
    message = "名稱格式不正確，只能包含中英文字母、數字、空白與 . _ ( ) -。"
)
public @interface ValidEntityName {
    String message() default "名稱格式不正確，只能包含中英文字母、數字、空白與 . _ ( ) -。";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
