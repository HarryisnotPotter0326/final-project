package com.neo_morpheus.template_backend.app.Bill;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillHistory;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillTuitionFeeFileModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillUpdateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Mapper.BillMapper;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumMemberRepository;
import com.neo_morpheus.template_backend.app.Grade.GradeRepository;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.NumbersOfWeekRepository;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.TeacherLevel.TeacherLevelRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.TuitionFee.TuitionFeeRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionService;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.BusinessException;
import com.neo_morpheus.template_backend.common.ErrorCode;
import com.neo_morpheus.template_backend.common.GlobalExceptionHandler;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.mock.web.MockHttpServletRequest;

class BillServiceNotificationRuleTest {
    @Mock BillRepository billRepository;
    @Mock GradeRepository gradeRepository;
    @Mock MasterDataRepository masterDataRepository;
    @Mock StudentRepository studentRepository;
    @Mock SubjectService subjectService;
    @Mock TeachingMethodService teachingMethodService;
    @Mock TeacherLevelRepository teacherLevelRepository;
    @Mock TuitionFeeRepository tuitionFeeRepository;
    @Mock NumbersOfWeekRepository numbersOfWeekRepository;
    @Mock BillHistoryRepository billHistoryRepository;
    @Mock BillRefundRepository billRefundRepository;
    @Mock BillRefundItemRepository billRefundItemRepository;
    @Mock BillMapper billMapper;
    @Mock StudentCourseBalanceService studentCourseBalanceService;
    @Mock StudentCourseBalanceRepository studentCourseBalanceRepository;
    @Mock StudentClassBalanceLedgerService studentClassBalanceLedgerService;
    @Mock CurriculumMemberRepository curriculumMemberRepository;
    @Mock TuitionFeeVersionService tuitionFeeVersionService;
    @Mock UuidRetryExecutor uuidRetryExecutor;
    @InjectMocks BillService service;

    private final UUID deptId = UUID.randomUUID();
    private final UUID billId = UUID.randomUUID();

    @BeforeEach
    void setup() {
        MockitoAnnotations.openMocks(this);
        DeptScopeContext.setDeptIds(Set.of(deptId));
    }

    @AfterEach
    void cleanup() {
        DeptScopeContext.clear();
    }

    @Test
    void parentNoticeBeforeBranchNoticeIsRejectedWith400() {
        Bill bill = bill(false, false);

        assertThatThrownBy(() -> service.markParentMessageSent(List.of(billId)))
            .isInstanceOfSatisfying(BusinessException.class, ex -> {
                assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.INVALID_PARAMETER);
                assertThat(ex.getMessage()).contains("繳費單尚未通知分部");
                int status = new GlobalExceptionHandler()
                    .handleBusiness(ex, new MockHttpServletRequest())
                    .getStatusCode()
                    .value();
                assertThat(status).isEqualTo(400);
            });
        assertThat(bill.getParentNotified()).isFalse();
        verify(billRepository, never()).saveAll(any());
    }

    @Test
    void parentNoticeAfterBranchNoticeMarksParentNotified() {
        Bill bill = bill(true, false);

        service.markParentMessageSent(List.of(billId));

        assertThat(bill.getParentNotified()).isTrue();
        verify(billRepository).saveAll(List.of(bill));
    }

    @Test
    void editingBillCannotMarkParentNotifiedBeforeBranchNotice() {
        Bill bill = bill(false, false);

        assertThatThrownBy(() -> service.update(billId, updateRequest(true)))
            .isInstanceOfSatisfying(BusinessException.class, ex ->
                assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.INVALID_PARAMETER)
            );
        assertThat(bill.getParentNotified()).isFalse();
        verify(billRepository, never()).save(any());
    }

    @Test
    void editingLegacyBillAlreadyMarkedParentNotifiedIsStillAllowed() {
        Bill bill = bill(false, true);
        when(billRepository.save(any(Bill.class))).thenAnswer(inv -> inv.getArgument(0));
        when(billMapper.toHistory(any(), any(Integer.class), any(), any())).thenReturn(new BillHistory());

        service.update(billId, updateRequest(true));

        assertThat(bill.getParentNotified()).isTrue();
        verify(billRepository).save(bill);
    }

    @Test
    void receiptExportRequiresBillUpdatePermission() throws NoSuchMethodException {
        RequirePermission permission = BillController.class
            .getMethod("exportReceiptFile", BillTuitionFeeFileModal.class)
            .getAnnotation(RequirePermission.class);

        assertThat(permission.value()).isEqualTo("BILL:UPDATE");
    }

    private Bill bill(boolean branchNotified, boolean parentNotified) {
        Bill bill = new Bill();
        bill.setId(billId);
        bill.setBranchNotified(branchNotified);
        bill.setParentNotified(parentNotified);
        bill.setCreatedBy(UUID.randomUUID());
        when(billRepository.findByIdAndStudentDeptIdIn(billId, Set.of(deptId)))
            .thenReturn(Optional.of(bill));
        return bill;
    }

    private BillUpdateModal updateRequest(Boolean parentNotified) {
        return new BillUpdateModal(null, null, null, null, null, parentNotified, null, null);
    }
}
