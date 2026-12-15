package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillDepartmentNotification;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import jakarta.transaction.Transactional;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class BillDepartmentNotificationService {
    private final BillRepository bills;
    private final BillDepartmentNotificationRepository notifications;
    private final BillDepartmentNotificationAuditService audit;
    private final DeptClosureRepository deptClosure;

    public BillDepartmentNotificationService(BillRepository bills, BillDepartmentNotificationRepository notifications,
                                             BillDepartmentNotificationAuditService audit, DeptClosureRepository deptClosure) {
        this.bills = bills;
        this.notifications = notifications;
        this.audit = audit;
        this.deptClosure = deptClosure;
    }

    @Transactional
    public void deliver(List<UUID> ids) {
        if (ids == null || ids.isEmpty()) throw new IllegalArgumentException("帳單 ID 清單不可為空。");
        Set<UUID> scope = DeptScopeContext.getDeptIds();
        if (scope.stream().noneMatch(deptId -> deptClosure.findLevelByDeptId(deptId) == 1)) {
            throw new SecurityException("只有總部可以投遞分部通知。");
        }
        List<Bill> batch = ids.stream().distinct()
            .map(id -> bills.findByIdAndStudentDeptIdIn(id, scope)
                .orElseThrow(() -> new SecurityException("無權限存取此帳單資料。id=" + id)))
            .toList();
        try {
            for (Bill bill : batch) {
            UUID id = bill.getId();
            BillDepartmentNotification notification = new BillDepartmentNotification();
            notification.setId(UUID.randomUUID());
            notification.setBillId(id);
            notification.setStudentId(bill.getStudent().getId());
            notification.setDeptId(bill.getStudent().getDeptId());
            notification.setSentAt(LocalDateTime.now());
            notification.setSentBy(SecurityContextUtil.getUserId());
            notification.setStatus("已投遞");
            notification.setContent("繳費單：學生 " + bill.getStudent().getName()
                + "，金額 " + bill.getTotalFee() + "，繳費期限 " + bill.getPaymentDeadline());
            notifications.saveAndFlush(notification);
            bill.setBranchNotified(true);
            bills.saveAndFlush(bill);
            }
        } catch (RuntimeException ex) {
            for (Bill bill : batch) {
                try {
                    audit.recordFailure(bill.getId(), bill.getStudent().getId(), bill.getStudent().getDeptId(),
                        "學生 " + bill.getStudent().getName() + "，批次投遞失敗，已回滾：" + ex.getMessage());
                } catch (RuntimeException auditFailure) {
                    ex.addSuppressed(auditFailure);
                }
            }
            throw ex;
        }
    }

    @Transactional
    public List<BillDepartmentNotification> history(UUID billId) {
        Set<UUID> scope = DeptScopeContext.getDeptIds();
        bills.findByIdAndStudentDeptIdIn(billId, scope)
            .orElseThrow(() -> new SecurityException("無權限存取此帳單資料。id=" + billId));
        return notifications.findByBillIdOrderBySentAtDesc(billId);
    }

    @Transactional
    public List<BillDepartmentNotification> inbox() {
        Set<UUID> scope = DeptScopeContext.getDeptIds();
        if (scope.isEmpty()) throw new SecurityException("目前角色沒有可管理的分部。");
        return notifications.findByDeptIdInOrderBySentAtDesc(scope);
    }
}
