package com.neo_morpheus.template_backend.app.OperationLog;

import com.neo_morpheus.template_backend.app.OperationLog.Domain.OperationLog;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface OperationLogRepository extends JpaRepository<OperationLog, UUID>, JpaSpecificationExecutor<OperationLog> {
}
