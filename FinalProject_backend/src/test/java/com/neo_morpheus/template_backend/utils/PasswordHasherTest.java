package com.neo_morpheus.template_backend.utils;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class PasswordHasherTest {

    private final PasswordHasher hasher = new PasswordHasher(new BCryptPasswordEncoder());

    @Test
    void hashProducesBcryptThatMatchesOnlyTheOriginalPassword() {
        String hashed = hasher.hash("secret-1");

        assertTrue(hasher.isHashed(hashed));
        assertNotEquals("secret-1", hashed);
        assertTrue(hasher.matches("secret-1", hashed));
        assertFalse(hasher.matches("secret-2", hashed));
    }

    @Test
    void legacyPlaintextStillMatchesUntilUpgraded() {
        assertFalse(hasher.isHashed("legacy-pass"));
        assertTrue(hasher.matches("legacy-pass", "legacy-pass"));
        assertFalse(hasher.matches("wrong-pass", "legacy-pass"));
    }

    @Test
    void nullPasswordsNeverMatch() {
        assertFalse(hasher.matches(null, hasher.hash("secret-1")));
        assertFalse(hasher.matches("secret-1", null));
    }
}
