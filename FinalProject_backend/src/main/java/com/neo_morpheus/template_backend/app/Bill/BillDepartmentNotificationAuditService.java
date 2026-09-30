package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.BillDepartmentNotification;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import java.time.LocalDateTime;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BillDepartmentNotificationAuditService {
    private final BillDepartmentNotificationRepository repository;

    public BillDepartmentNotificationAuditService(BillDepartmentNotificationRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailure(UUID billId, UUID studentId, UUID deptId, String reason) {
        BillDepartmentNotification entry = new BillDepartmentNotification();
        entry.setId(UUID.randomUUID());
        entry.setBillId(billId);
        entry.setStudentId(studentId);
        entry.setDeptId(deptId);
        entry.setSentAt(LocalDateTime.now());
        entry.setSentBy(SecurityContextUtil.getUserId());
        entry.setStatus("失敗");
        entry.setContent("繳費單 " + billId + " 投遞失敗：" + reason);
        repository.save(entry);
    }
}
