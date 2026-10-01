package com.neo_morpheus.template_backend.app.Bill;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillDepartmentNotification;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class BillDepartmentNotificationServiceTest {
    @AfterEach void cleanup() { DeptScopeContext.clear(); }

    @Test
    void resendCreatesSeparateAuditableDelivery() {
        BillRepository bills = Mockito.mock(BillRepository.class);
        BillDepartmentNotificationRepository notifications = Mockito.mock(BillDepartmentNotificationRepository.class);
        UUID billId = UUID.randomUUID();
        UUID deptId = UUID.randomUUID();
        DeptScopeContext.setDeptIds(Set.of(deptId));
        DeptClosureRepository deptClosure = Mockito.mock(DeptClosureRepository.class);
        when(deptClosure.findLevelByDeptId(deptId)).thenReturn(1);
        Student student = new Student();
        student.setDeptId(deptId);
        student.setName("測試學生");
        Bill bill = new Bill();
        bill.setId(billId);
        bill.setStudent(student);
        bill.setTotalFee(new BigDecimal("1000"));
        when(bills.findByIdAndStudentDeptIdIn(eq(billId), any())).thenReturn(Optional.of(bill));
        List<BillDepartmentNotification> saved = new ArrayList<>();
        when(notifications.saveAndFlush(any())).thenAnswer(call -> {
            BillDepartmentNotification entry = call.getArgument(0);
            saved.add(entry);
            return entry;
        });
        var service = new BillDepartmentNotificationService(bills, notifications,
            Mockito.mock(BillDepartmentNotificationAuditService.class), deptClosure);
        service.deliver(List.of(billId));
        service.deliver(List.of(billId));
        assertThat(saved).hasSize(2);
        assertThat(saved.get(0).getId()).isNotEqualTo(saved.get(1).getId());
        assertThat(saved).allSatisfy(entry -> {
            assertThat(entry.getDeptId()).isEqualTo(deptId);
            assertThat(entry.getStatus()).isEqualTo("已投遞");
            assertThat(entry.getSentAt()).isNotNull();
        });
        verify(bills, times(2)).saveAndFlush(bill);
    }

    @Test
    void deliveryFailureIsAuditedBeforeErrorReturns() {
        BillRepository bills = Mockito.mock(BillRepository.class);
        BillDepartmentNotificationRepository notifications = Mockito.mock(BillDepartmentNotificationRepository.class);
        BillDepartmentNotificationAuditService audit = Mockito.mock(BillDepartmentNotificationAuditService.class);
        UUID billId = UUID.randomUUID();
        UUID deptId = UUID.randomUUID();
        UUID studentId = UUID.randomUUID();
        DeptScopeContext.setDeptIds(Set.of(deptId));
        DeptClosureRepository deptClosure = Mockito.mock(DeptClosureRepository.class);
        when(deptClosure.findLevelByDeptId(deptId)).thenReturn(1);
        Student student = new Student();
        student.setId(studentId);
        student.setDeptId(deptId);
        student.setName("王小明");
        Bill bill = new Bill();
        bill.setId(billId);
        bill.setStudent(student);
        when(bills.findByIdAndStudentDeptIdIn(eq(billId), any())).thenReturn(Optional.of(bill));
        when(notifications.saveAndFlush(any())).thenThrow(new IllegalStateException("投遞儲存失敗"));
        var service = new BillDepartmentNotificationService(bills, notifications, audit, deptClosure);
        assertThatThrownBy(() -> service.deliver(List.of(billId)))
            .isInstanceOf(IllegalStateException.class).hasMessageContaining("投遞儲存失敗");
        verify(audit).recordFailure(billId, studentId, deptId, "學生 王小明，批次投遞失敗，已回滾：投遞儲存失敗");
    }

    @Test
    void branchCannotSendHeadquartersNotification() {
        UUID deptId = UUID.randomUUID();
        DeptScopeContext.setDeptIds(Set.of(deptId));
        DeptClosureRepository deptClosure = Mockito.mock(DeptClosureRepository.class);
        when(deptClosure.findLevelByDeptId(deptId)).thenReturn(2);
        var service = new BillDepartmentNotificationService(Mockito.mock(BillRepository.class),
            Mockito.mock(BillDepartmentNotificationRepository.class),
            Mockito.mock(BillDepartmentNotificationAuditService.class), deptClosure);
        assertThatThrownBy(() -> service.deliver(List.of(UUID.randomUUID())))
            .isInstanceOf(SecurityException.class).hasMessageContaining("只有總部");
    }

    @Test
    void batchIsFullyScopedBeforeAnyDeliveryIsRecorded() {
        BillRepository bills = Mockito.mock(BillRepository.class);
        BillDepartmentNotificationRepository notifications = Mockito.mock(BillDepartmentNotificationRepository.class);
        DeptClosureRepository deptClosure = Mockito.mock(DeptClosureRepository.class);
        UUID deptId = UUID.randomUUID();
        UUID firstId = UUID.randomUUID();
        UUID secondId = UUID.randomUUID();
        DeptScopeContext.setDeptIds(Set.of(deptId));
        when(deptClosure.findLevelByDeptId(deptId)).thenReturn(1);
        Bill first = new Bill();
        first.setId(firstId);
        when(bills.findByIdAndStudentDeptIdIn(eq(firstId), any())).thenReturn(Optional.of(first));
        when(bills.findByIdAndStudentDeptIdIn(eq(secondId), any())).thenReturn(Optional.empty());
        var service = new BillDepartmentNotificationService(bills, notifications,
            Mockito.mock(BillDepartmentNotificationAuditService.class), deptClosure);
        assertThatThrownBy(() -> service.deliver(List.of(firstId, secondId)))
            .isInstanceOf(SecurityException.class);
        verify(notifications, never()).saveAndFlush(any());
    }
}
