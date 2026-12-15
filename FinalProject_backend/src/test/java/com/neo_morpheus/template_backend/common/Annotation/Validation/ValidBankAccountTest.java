package com.neo_morpheus.template_backend.common.Annotation.Validation;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

class ValidBankAccountTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    private record Holder(@ValidBankAccount String bankAccount) {}

    @ParameterizedTest
    @ValueSource(strings = {"0001234567", "000123456789", "00012345678901"})
    void acceptsTenToFourteenDigits(String value) {
        assertTrue(validator.validate(new Holder(value)).isEmpty());
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   ", "000123456", "000123456789012", "00012345678A", "0001-234567"})
    void rejectsMissingBlankWrongLengthOrNonDigits(String value) {
        assertFalse(validator.validate(new Holder(value)).isEmpty());
    }
}
