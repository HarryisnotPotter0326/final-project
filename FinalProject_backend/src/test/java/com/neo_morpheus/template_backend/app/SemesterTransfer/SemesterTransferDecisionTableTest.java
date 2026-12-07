package com.neo_morpheus.template_backend.app.SemesterTransfer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeViewModal;
import com.neo_morpheus.template_backend.app.Grade.GradeService;
import com.neo_morpheus.template_backend.app.MasterData.Domain.MasterData;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.SemesterTransferHistory;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.SemesterTransferTriggerType;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.common.AuditorContext;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * T-02 決策表：BR-09 學年轉換每個年度只能成功執行一次（手動或排程都一樣）；分部帳號不能查看轉換儀表板。
 *
 * <p>條件 3 個（2³ = 8 列）：C1 今年已執行、C2 觸發方式（手動／排程）、C3 角色範圍（總部／分部）。
 * 排程以系統身分執行，不讀取使用者的分部範圍，因此 C3 對排程列不影響結果。
 *
 * <pre>
 * 列 | C1 已執行 | C2 方式 | C3 範圍 | 預期
 * R1 | N        | 手動    | 總部    | 成功，學生升一級，寫入 MANUAL 紀錄
 * R2 | N        | 手動    | 分部    | 拒絕（SecurityException → 403），學生不變
 * R3 | N        | 排程    | 總部    | 成功，寫入 AUTOMATIC 紀錄
 * R4 | N        | 排程    | 分部    | 成功（排程不看分部範圍），寫入 AUTOMATIC 紀錄
 * R5 | Y        | 手動    | 總部    | 拒絕（IllegalArgumentException → 400），學生不變
 * R6 | Y        | 手動    | 分部    | 拒絕（403），學生不變
 * R7 | Y        | 排程    | 總部    | 不執行（回傳空），學生不變
 * R8 | Y        | 排程    | 分部    | 不執行（回傳空），學生不變
 * </pre>
 *
 * 歷史紀錄 Repository 以記憶體 fake 取代，檢查紀錄筆數與學生年級（狀態），不驗證呼叫次數。
 */
class SemesterTransferDecisionTableTest {
    private final UUID hqDept = UUID.randomUUID();
    private final UUID branchDept = UUID.randomUUID();
    private final UUID grade7 = UUID.randomUUID();
    private final UUID grade8 = UUID.randomUUID();
    private final List<SemesterTransferHistory> histories = new ArrayList<>();
    private Student student;
    private SemesterTransferService service;

    @BeforeEach
    void setup() {
        GradeService gradeService = mock(GradeService.class);
        StudentRepository studentRepository = mock(StudentRepository.class);
        MasterDataRepository masterDataRepository = mock(MasterDataRepository.class);
        SemesterTransferHistoryRepository historyRepository = mock(SemesterTransferHistoryRepository.class);
        DeptClosureRepository closureRepository = mock(DeptClosureRepository.class);

        when(gradeService.listOrdered()).thenReturn(List.of(
            new GradeViewModal(grade7, "測試-國一", null, 7),
            new GradeViewModal(grade8, "測試-國二", null, 8)));
        student = new Student();
        student.setId(UUID.randomUUID());
        student.setName("測試-學生");
        student.setGradeId(grade7);
        lenient().when(studentRepository.findByGradeIdIn(any()))
            .thenAnswer(inv -> inv.<java.util.Collection<UUID>>getArgument(0).contains(student.getGradeId())
                ? List.of(student) : List.of());
        // 排程時間設為每年 01-01 00:00：不論何時執行都已到期，不依賴「現在幾點」
        MasterData schedule = new MasterData();
        schedule.setName("SEMESTER_TRANSFER_DATE");
        schedule.setValue("01-01T00:00");
        lenient().when(masterDataRepository.findByName("SEMESTER_TRANSFER_DATE")).thenReturn(Optional.of(schedule));
        lenient().when(closureRepository.findLevelByDeptId(hqDept)).thenReturn(1);
        lenient().when(closureRepository.findLevelByDeptId(branchDept)).thenReturn(2);

        lenient().when(historyRepository.existsByTransferYear(anyInt()))
            .thenAnswer(inv -> histories.stream().anyMatch(h -> h.getTransferYear().equals(inv.getArgument(0))));
        lenient().when(historyRepository.findByTransferYear(anyInt()))
            .thenAnswer(inv -> histories.stream().filter(h -> h.getTransferYear().equals(inv.getArgument(0))).findFirst());
        lenient().when(historyRepository.save(any(SemesterTransferHistory.class))).thenAnswer(inv -> {
            histories.add(inv.getArgument(0));
            return inv.getArgument(0);
        });

        service = new SemesterTransferService(gradeService, studentRepository, masterDataRepository,
            historyRepository, closureRepository, new UuidRetryExecutor(), new AuditorContext());
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken(UUID.randomUUID().toString(), null, List.of()));
    }

    @AfterEach
    void cleanup() {
        DeptScopeContext.clear();
        SecurityContextHolder.clearContext();
    }

    @ParameterizedTest(name = "BR09 {0}：已執行={1} 方式={2} 範圍={3} → {4}")
    @CsvSource({
        "R1, N, 手動, 總部, 成功",
        "R2, N, 手動, 分部, 403",
        "R3, N, 排程, 總部, 成功",
        "R4, N, 排程, 分部, 成功",
        "R5, Y, 手動, 總部, 400",
        "R6, Y, 手動, 分部, 403",
        "R7, Y, 排程, 總部, 不執行",
        "R8, Y, 排程, 分部, 不執行",
    })
    void BR09_decision_table(String row, String executed, String trigger, String scope, String expected) {
        int year = LocalDate.now().getYear();
        if (executed.equals("Y")) {
            histories.add(history(year, SemesterTransferTriggerType.MANUAL));
        }
        DeptScopeContext.setDeptIds(Set.of(scope.equals("總部") ? hqDept : branchDept));
        int historiesBefore = histories.size();

        switch (expected) {
            case "成功" -> {
                if (trigger.equals("手動")) {
                    assertThat(service.triggerManually().transferredStudentCount()).isEqualTo(1);
                } else {
                    assertThat(service.triggerAutomaticallyIfDue()).isPresent();
                }
                assertThat(student.getGradeId()).as(row + " 學生升一級").isEqualTo(grade8);
                assertThat(histories).hasSize(historiesBefore + 1);
                assertThat(histories.get(histories.size() - 1).getTriggerType()).isEqualTo(
                    trigger.equals("手動") ? SemesterTransferTriggerType.MANUAL : SemesterTransferTriggerType.AUTOMATIC);
            }
            case "403" -> assertThatThrownBy(service::triggerManually).as(row)
                .isInstanceOf(SecurityException.class);
            case "400" -> assertThatThrownBy(service::triggerManually).as(row)
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("本年度已執行過");
            case "不執行" -> assertThat(service.triggerAutomaticallyIfDue()).as(row).isEmpty();
            default -> throw new IllegalArgumentException(expected);
        }
        if (!expected.equals("成功")) {
            assertThat(student.getGradeId()).as(row + " 學生不變").isEqualTo(grade7);
            assertThat(histories).as(row + " 不新增紀錄").hasSize(historiesBefore);
        }
    }

    @Test
    void BR09_manual_then_schedule_in_same_year_runs_only_once() {
        DeptScopeContext.setDeptIds(Set.of(hqDept));

        service.triggerManually();
        assertThat(service.triggerAutomaticallyIfDue()).isEmpty();

        // 只升一級：國一 → 國二，不會再被排程升第二次
        assertThat(student.getGradeId()).isEqualTo(grade8);
        assertThat(histories).hasSize(1);
    }

    @Test
    void BR09_schedule_then_manual_in_same_year_is_rejected() {
        assertThat(service.triggerAutomaticallyIfDue()).isPresent();
        DeptScopeContext.setDeptIds(Set.of(hqDept));

        assertThatThrownBy(service::triggerManually).isInstanceOf(IllegalArgumentException.class);
        assertThat(histories).hasSize(1);
    }

    @Test
    void BR09_branch_cannot_view_dashboard() {
        DeptScopeContext.setDeptIds(Set.of(branchDept));

        assertThatThrownBy(service::getDashboard).isInstanceOf(SecurityException.class);
    }

    private SemesterTransferHistory history(int year, SemesterTransferTriggerType type) {
        SemesterTransferHistory history = new SemesterTransferHistory();
        history.setId(UUID.randomUUID());
        history.setTransferYear(year);
        history.setTriggerType(type);
        history.setTransferredStudentCount(0);
        return history;
    }
}
