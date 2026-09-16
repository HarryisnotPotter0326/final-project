package com.neo_morpheus.template_backend.app.RaiseRule;

import com.neo_morpheus.template_backend.app.RaiseRule.Domain.RaiseRule;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface RaiseRuleRepository extends JpaRepository<RaiseRule, UUID>, JpaSpecificationExecutor<RaiseRule> {
}
