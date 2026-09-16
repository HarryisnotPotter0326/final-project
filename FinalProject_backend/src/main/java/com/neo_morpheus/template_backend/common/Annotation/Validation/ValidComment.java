package com.neo_morpheus.template_backend.common.Annotation.Validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Documented
@Size(max = 1000)
@Constraint(validatedBy = {})
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Pattern(
    regexp = "^[\\p{L}\\p{N}\\p{P}\\p{S}\\s]*$",
    message = "備註格式不正確。"
)
public @interface ValidComment {
    String message() default "備註格式不正確。";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
