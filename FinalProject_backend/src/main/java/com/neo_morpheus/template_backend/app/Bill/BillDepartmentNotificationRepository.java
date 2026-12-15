package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.BillDepartmentNotification;
import java.util.List;
import java.util.Collection;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillDepartmentNotificationRepository extends JpaRepository<BillDepartmentNotification, UUID> {
    List<BillDepartmentNotification> findByBillIdOrderBySentAtDesc(UUID billId);
    List<BillDepartmentNotification> findByDeptIdInOrderBySentAtDesc(Collection<UUID> deptIds);
}
