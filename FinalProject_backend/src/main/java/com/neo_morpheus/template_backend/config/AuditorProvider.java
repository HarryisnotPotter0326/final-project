package com.neo_morpheus.template_backend.config;

import com.neo_morpheus.template_backend.common.AuditorContext;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.AuditorAware;
import org.springframework.stereotype.Component;

@Component
public class AuditorProvider implements AuditorAware<UUID> {

    private final AuditorContext auditorContext;

    public AuditorProvider(AuditorContext auditorContext) {
        this.auditorContext = auditorContext;
    }

    @Override
    public Optional<UUID> getCurrentAuditor() {
        return auditorContext.getCurrentAuditor()
            .or(() -> Optional.ofNullable(SecurityContextUtil.getUserId()));
    }
}
