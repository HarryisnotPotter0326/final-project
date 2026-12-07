package com.neo_morpheus.template_backend.app.Bill;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillHistory;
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
import com.neo_morpheus.template_backend.common.BusinessException;
import com.neo_morpheus.template_backend.common.GlobalExceptionHandler;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.mock.web.MockHttpServletRequest;

/**
 * T-02 決策表：BR-08 後端通知規則。
 *
 * <p>條件 3 個（2³ = 8 列）：C1 已通知分部、C2 已標記通知家長、C3 操作（標記＝「通知家長」動作；編輯＝繳費單編輯表單送出
 * parentNotified=true）。規則：尚未通知分部的繳費單不得標記為已通知家長（400）；舊資料若已標記，仍可編輯。
 *
 * <pre>
 * 列 | C1 分部 | C2 家長 | C3 操作 | 預期
 * R1 | Y      | N      | 標記    | 成功，家長=Y
 * R2 | Y      | Y      | 標記    | 成功，家長=Y
 * R3 | N      | N      | 標記    | 400，家長仍=N
 * R4 | N      | Y      | 標記    | 400（標記動作本身要求先通知分部）
 * R5 | Y      | N      | 編輯    | 成功，家長=Y
 * R6 | Y      | Y      | 編輯    | 成功，家長=Y
 * R7 | N      | N      | 編輯    | 400，家長仍=N
 * R8 | N      | Y      | 編輯    | 成功（舊資料仍可編輯），家長=Y
 * </pre>
 */
class BillNotificationDecisionTableTest {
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
        lenient().when(billRepository.save(any(Bill.class))).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(billMapper.toHistory(any(), any(Integer.class), any(), any())).thenReturn(new BillHistory());
    }

    @AfterEach
    void cleanup() {
        DeptScopeContext.clear();
    }

    @ParameterizedTest(name = "BR08 {0}：分部={1} 家長={2} 操作={3} → {4}")
    @CsvSource({
        "R1, Y, N, 標記, 成功",
        "R2, Y, Y, 標記, 成功",
        "R3, N, N, 標記, 400",
        "R4, N, Y, 標記, 400",
        "R5, Y, N, 編輯, 成功",
        "R6, Y, Y, 編輯, 成功",
        "R7, N, N, 編輯, 400",
        "R8, N, Y, 編輯, 成功",
    })
    void BR08_backend_decision_table(String row, String branch, String parent, String action, String expected) {
        Bill bill = bill(branch.equals("Y"), parent.equals("Y"));
        Runnable operation = action.equals("標記")
            ? () -> service.markParentMessageSent(List.of(billId))
            : () -> service.update(billId, new BillUpdateModal(null, null, null, null, null, true, null, null));

        if (expected.equals("成功")) {
            operation.run();
            assertThat(bill.getParentNotified()).as(row).isTrue();
        } else {
            assertThatThrownBy(operation::run).as(row)
                .isInstanceOfSatisfying(BusinessException.class, ex -> {
                    int status = new GlobalExceptionHandler()
                        .handleBusiness(ex, new MockHttpServletRequest())
                        .getStatusCode().value();
                    assertThat(status).isEqualTo(400);
                    assertThat(ex.getMessage()).contains("尚未通知分部");
                });
            // 被拒絕時狀態不變
            assertThat(bill.getParentNotified()).as(row).isEqualTo(parent.equals("Y"));
        }
        // 任何列都不會改變「已通知分部」
        assertThat(bill.getBranchNotified()).as(row).isEqualTo(branch.equals("Y"));
    }

    private Bill bill(boolean branchNotified, boolean parentNotified) {
        Bill bill = new Bill();
        bill.setId(billId);
        bill.setBranchNotified(branchNotified);
        bill.setParentNotified(parentNotified);
        bill.setCreatedBy(UUID.randomUUID());
        when(billRepository.findByIdAndStudentDeptIdIn(billId, Set.of(deptId))).thenReturn(Optional.of(bill));
        return bill;
    }
}
