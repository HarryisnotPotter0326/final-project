package com.neo_morpheus.template_backend.common;

import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

@Component
public class AuditorContext {

    private static final ThreadLocal<UUID> CURRENT_AUDITOR = new ThreadLocal<>();

    public Optional<UUID> getCurrentAuditor() {
        return Optional.ofNullable(CURRENT_AUDITOR.get());
    }

    public void setCurrentAuditor(UUID userId) {
        CURRENT_AUDITOR.set(userId);
    }

    public void clear() {
        CURRENT_AUDITOR.remove();
    }

    public <T> T runAs(UUID userId, Supplier<T> action) {
        UUID previous = CURRENT_AUDITOR.get();
        CURRENT_AUDITOR.set(userId);
        try {
            return action.get();
        } finally {
            if (previous == null) {
                CURRENT_AUDITOR.remove();
            } else {
                CURRENT_AUDITOR.set(previous);
            }
        }
    }

    public void runAs(UUID userId, Runnable action) {
        runAs(userId, () -> {
            action.run();
            return null;
        });
    }
}
