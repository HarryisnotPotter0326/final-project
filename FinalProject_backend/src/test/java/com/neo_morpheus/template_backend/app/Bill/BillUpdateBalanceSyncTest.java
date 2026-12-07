package com.neo_morpheus.template_backend.app.Bill;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillHistory;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillItemModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillUpdateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Mapper.BillMapperImpl;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumMemberRepository;
import com.neo_morpheus.template_backend.app.Grade.GradeRepository;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.NumbersOfWeekRepository;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.BalanceFakes;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceRepository;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.TeacherLevel.TeacherLevelRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.TuitionFee.TuitionFeeRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionService;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * T-01／T-08 補強：BR-05 透過 BillService.update（繳費單編輯、確認收款、改回未繳費）時，
 * 已購時數與流水帳在同一次呼叫內同步。
 *
 * <p>BillService 以真實的 StudentCourseBalanceService、StudentClassBalanceLedgerService（記憶體 fake Repository）
 * 與 MapStruct 產生的 BillMapperImpl 組成；只檢查狀態（已購時數、流水帳加總、繳費單欄位）。每堂 1.5 小時。
 */
class BillUpdateBalanceSyncTest {
    private final UUID deptId = UUID.randomUUID();
    private BalanceFakes f;
    private BillService service;
    private BillRepository billRepository;

    @BeforeEach
    void setup() {
        f = new BalanceFakes();
        f.student.setDeptId(deptId);
        DeptScopeContext.setDeptIds(Set.of(deptId));
        billRepository = mock(BillRepository.class);
        when(billRepository.save(any(Bill.class))).thenAnswer(inv -> inv.getArgument(0));
        BillHistoryRepository histories = mock(BillHistoryRepository.class);
        when(histories.findTopByBillIdOrderByVersionDesc(any())).thenReturn(Optional.empty());
        when(histories.save(any(BillHistory.class))).thenAnswer(inv -> inv.getArgument(0));
        GradeRepository grades = mock(GradeRepository.class);
        when(grades.findById(any())).thenReturn(Optional.empty());

        service = new BillService(billRepository, grades, mock(MasterDataRepository.class),
            mock(StudentRepository.class), mock(SubjectService.class), mock(TeachingMethodService.class),
            mock(TeacherLevelRepository.class), mock(TuitionFeeRepository.class), mock(NumbersOfWeekRepository.class),
            histories, mock(BillRefundRepository.class), mock(BillRefundItemRepository.class), new BillMapperImpl(),
            f.balanceService, mock(StudentCourseBalanceRepository.class), f.ledgerService,
            mock(CurriculumMemberRepository.class), mock(TuitionFeeVersionService.class), new UuidRetryExecutor());
    }

    @AfterEach
    void cleanup() {
        DeptScopeContext.clear();
    }

    @Test
    void BR05_UC02_confirm_payment_by_editing_status_adds_purchased_hours_and_ledger() {
        Bill bill = billInScope(8, Bill.BillStatus.未繳費);

        BillViewModal view = service.update(bill.getId(), status(Bill.BillStatus.已繳費));

        // 8 堂 × 1.5 = 12 小時，同一次呼叫內額度與流水帳都更新
        assertThat(f.purchasedHours()).isEqualByComparingTo("12");
        assertThat(f.ledgerTotal()).isEqualByComparingTo("12");
        assertThat(f.student.getRemainingClasses()).isEqualByComparingTo("12");
        assertThat(view).isNotNull();
        assertThat(view.id()).isEqualTo(bill.getId());
        assertThat(bill.getStatus()).isEqualTo(Bill.BillStatus.已繳費);
        assertThat(bill.getPaymentTime()).as("收款時記錄繳費時間").isNotNull();
    }

    @Test
    void BR05_reverting_paid_bill_to_unpaid_deducts_purchased_hours_and_ledger() {
        Bill bill = billInScope(8, Bill.BillStatus.未繳費);
        service.update(bill.getId(), status(Bill.BillStatus.已繳費));

        service.update(bill.getId(), status(Bill.BillStatus.未繳費));

        assertThat(f.purchasedHours()).isEqualByComparingTo("0");
        assertThat(f.ledgerTotal()).isEqualByComparingTo("0");
        assertThat(bill.getPaymentTime()).as("改回未繳費時清除繳費時間").isNull();
    }

    @Test
    void BR05_editing_unpaid_bill_without_status_change_does_not_add_hours() {
        Bill bill = billInScope(8, Bill.BillStatus.未繳費);

        service.update(bill.getId(), new BillUpdateModal(null, null, null, null, null, null, "測試-備註", null));

        assertThat(f.purchasedHours()).isEqualByComparingTo("0");
        assertThat(bill.getComment()).isEqualTo("測試-備註");
    }

    @Test
    void BR05_changing_subject_of_paid_bill_moves_purchased_hours_to_new_subject() {
        Bill bill = billInScope(8, Bill.BillStatus.未繳費);
        service.update(bill.getId(), status(Bill.BillStatus.已繳費));
        UUID newSubject = UUID.randomUUID();

        service.update(bill.getId(), new BillUpdateModal(null, null, null, null, null, null, null, List.of(
            new BillItemModal(newSubject, f.methodId, UUID.randomUUID(), Map.of(UUID.randomUUID(), 1), 4,
                new BigDecimal("1000"), new BigDecimal("200")))));

        // 原科目扣回為 0；新科目 4 堂 × 1.5 = 6 小時；流水帳 12 → 6
        assertThat(f.purchasedHours(f.subjectId)).isEqualByComparingTo("0");
        assertThat(f.purchasedHours(newSubject)).isEqualByComparingTo("6");
        assertThat(f.ledgerTotal()).isEqualByComparingTo("6");
    }

    @Test
    void BR05_changing_number_of_classes_of_paid_bill_adjusts_purchased_hours() {
        Bill bill = billInScope(8, Bill.BillStatus.未繳費);
        service.update(bill.getId(), status(Bill.BillStatus.已繳費));

        service.update(bill.getId(), new BillUpdateModal(null, null, null, null, null, null, null, List.of(
            new BillItemModal(f.subjectId, f.methodId, UUID.randomUUID(), Map.of(UUID.randomUUID(), 1), 10,
                new BigDecimal("1000"), new BigDecimal("200")))));

        // 10 堂 × 1.5 = 15 小時
        assertThat(f.purchasedHours()).isEqualByComparingTo("15");
        assertThat(f.ledgerTotal()).isEqualByComparingTo("15");
    }

    private Bill billInScope(int classes, Bill.BillStatus status) {
        Bill bill = f.newBill(classes);
        bill.setStatus(status);
        bill.setCreatedBy(UUID.randomUUID());
        when(billRepository.findByIdAndStudentDeptIdIn(bill.getId(), Set.of(deptId))).thenReturn(Optional.of(bill));
        return bill;
    }

    private BillUpdateModal status(Bill.BillStatus status) {
        return new BillUpdateModal(null, null, null, null, status, null, null, null);
    }
}
