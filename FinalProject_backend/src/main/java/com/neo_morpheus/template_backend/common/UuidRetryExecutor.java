package com.neo_morpheus.template_backend.common;

import java.sql.SQLException;
import java.util.UUID;
import java.util.function.Function;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;

@Component
public class UuidRetryExecutor {

    private static final int MAX_RETRIES = 3;

    public <T> T executeWithUuid(Function<UUID, T> action) {
        for (int attempt = 0; attempt < MAX_RETRIES; attempt++) {
            UUID id = UUID.randomUUID();
            try {
                return action.apply(id);
            } catch (DataIntegrityViolationException ex) {
                if (!isPrimaryKeyViolation(ex) || attempt == MAX_RETRIES - 1) {
                    throw ex;
                }
            }
        }
        throw new IllegalStateException("UUID retry exhausted unexpectedly.");
    }

    private boolean isPrimaryKeyViolation(Throwable ex) {
        Throwable current = ex;
        while (current != null) {
            if (current instanceof SQLException sql) {
                if ("23505".equals(sql.getSQLState())) {
                    String msg = sql.getMessage();
                    return msg != null && msg.toLowerCase().contains("pkey");
                }
            }
            current = current.getCause();
        }
        return false;
    }
}
