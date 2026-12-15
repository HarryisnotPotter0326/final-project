package com.neo_morpheus.template_backend.app.Bill;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;

import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillTuitionFeeCalculateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillTuitionFeeViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Mapper.BillMapper;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumMemberRepository;
import com.neo_morpheus.template_backend.app.Grade.GradeRepository;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.NumbersOfWeek;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.NumbersOfWeekRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.TeacherLevel.TeacherLevelRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.TuitionFee;
import com.neo_morpheus.template_backend.app.TuitionFee.TuitionFeeRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionService;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

/**
 * T-01 等價分割＋邊界值：BR-01 學費試算。
 *
 * <p>預期值一律依任務書第 4 節 BR-01 手算後寫死，不從實作推導：
 * <ul>
 *   <li>小計＝Σ（老師級數單價 × 次數）</li>
 *   <li>折讓＝100 ×（次數總和 − 1）；次數總和 ≤ 0 時拒絕</li>
 *   <li>月數＝堂數 ÷ 每週堂數 ÷ 4，每次除法四捨五入到小數 2 位</li>
 *   <li>月數折扣依月數整數部分：&lt; 3 為 1、3～5 為 0.95、≥ 6 為 0.9</li>
 *   <li>學費＝（小計 − 折讓）× 月數 × 折扣率；雜費＝月數 × 200</li>
 * </ul>
 * Repository 以 stub 提供固定的單價與每週堂數，只驗證回傳的數值。
 */
class BillTuitionFeeBoundaryTest {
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
    private final UUID studentId = UUID.randomUUID();
    private final UUID gradeId = UUID.randomUUID();
    private final UUID versionId = UUID.randomUUID();
    private final UUID teachingMethodId = UUID.randomUUID();
    private final UUID numbersOfWeekId = UUID.randomUUID();
    private final UUID levelA = UUID.randomUUID();
    private final UUID levelB = UUID.randomUUID();

    @BeforeEach
    void setup() {
        MockitoAnnotations.openMocks(this);
        DeptScopeContext.setDeptIds(Set.of(deptId));
        Student student = new Student();
        student.setId(studentId);
        student.setGradeId(gradeId);
        student.setDeptId(deptId);
        student.setTuitionFeeVersionId(versionId);
        lenient().when(studentRepository.findByIdAndDeptIdIn(studentId, Set.of(deptId)))
            .thenReturn(Optional.of(student));
        lenient().when(tuitionFeeVersionService.resolveBillVersion(any())).thenReturn(versionId);
        unitFee(levelA, "1000");
        unitFee(levelB, "1200");
        weeklyClasses("1");
    }

    @AfterEach
    void cleanup() {
        DeptScopeContext.clear();
    }

    // ---- 月數邊界與四捨五入（每級一列：每週堂數、堂數、預期學費、預期雜費） ----
    @ParameterizedTest(name = "BR01 每週{0}堂、{1}堂 → 月數 {2}、折扣 {3}：學費 {4}、雜費 {5}")
    @CsvSource({
        // 每週 1 堂：11/1=11.00，11.00/4=2.75 → 整數 2 → 折扣 1；學費 1000×2.75×1=2750；雜費 2.75×200=550
        "1, 11, 2.75, 1,    2750,   550",
        // 每週 1 堂：12/1=12.00，/4=3.00 → 整數 3 → 0.95；學費 1000×3×0.95=2850；雜費 600
        "1, 12, 3.00, 0.95, 2850,   600",
        // 每週 1 堂：23/1=23.00，/4=5.75 → 整數 5 → 0.95；學費 1000×5.75×0.95=5462.5；雜費 1150
        "1, 23, 5.75, 0.95, 5462.5, 1150",
        // 每週 1 堂：24/1=24.00，/4=6.00 → 整數 6 → 0.9；學費 1000×6×0.9=5400；雜費 1200
        "1, 24, 6.00, 0.9,  5400,   1200",
        // 每週 3 堂：35/3=11.666…→11.67，11.67/4=2.9175→2.92 → 整數 2 → 1；學費 1000×2.92=2920；雜費 2.92×200=584
        "3, 35, 2.92, 1,    2920,   584",
        // 每週 3 堂：36/3=12.00，/4=3.00 → 0.95；學費 1000×3×0.95=2850；雜費 600
        "3, 36, 3.00, 0.95, 2850,   600",
    })
    void BR01_months_boundary_and_rounding(
        String weekly, int classes, String months, String rate, String tuition, String supplement
    ) {
        weeklyClasses(weekly);

        BillTuitionFeeViewModal result = service.calculateTuitionFee(request(Map.of(levelA, 1), classes));

        assertThat(result.tuitionFee()).isEqualByComparingTo(tuition);
        assertThat(result.supplementFee()).isEqualByComparingTo(supplement);
    }

    // ---- 次數總和：0 拒絕；1/2/3 對應折讓 0/100/200（月數固定 3.00、折扣 0.95） ----
    @ParameterizedTest(name = "BR01 次數總和 {0} → 學費 {1}")
    @CsvSource({
        // (1000×1 − 100×0) × 3 × 0.95 = 2850
        "1, 2850",
        // (1000×2 − 100×1) × 3 × 0.95 = 1900 × 2.85 = 5415
        "2, 5415",
        // (1000×3 − 100×2) × 3 × 0.95 = 2800 × 2.85 = 7980
        "3, 7980",
    })
    void BR01_count_total_discount(int count, String tuition) {
        BillTuitionFeeViewModal result = service.calculateTuitionFee(request(Map.of(levelA, count), 12));

        assertThat(result.tuitionFee()).isEqualByComparingTo(tuition);
        // 雜費只跟月數有關：3.00 × 200 = 600
        assertThat(result.supplementFee()).isEqualByComparingTo("600");
    }

    @Test
    void BR01_count_total_zero_is_rejected() {
        assertThatThrownBy(() -> service.calculateTuitionFee(request(Map.of(levelA, 0), 12)))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("次數總和");
    }

    @Test
    void BR01_count_total_negative_only_is_rejected() {
        assertThatThrownBy(() -> service.calculateTuitionFee(request(Map.of(levelA, -2), 12)))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void BR01_subtotal_sums_every_teacher_level() {
        Map<UUID, Integer> levels = new LinkedHashMap<>();
        levels.put(levelA, 1);
        levels.put(levelB, 1);

        BillTuitionFeeViewModal result = service.calculateTuitionFee(request(levels, 12));

        // 小計 1000×1 + 1200×1 = 2200；折讓 100×(2−1)=100；(2200−100)×3×0.95 = 5985
        assertThat(result.tuitionFee()).isEqualByComparingTo("5985");
        assertThat(result.supplementFee()).isEqualByComparingTo("600");
    }

    @Test
    void BR01_teacher_level_with_zero_count_contributes_nothing_even_without_fee_setting() {
        UUID levelWithoutFee = UUID.randomUUID();
        Map<UUID, Integer> levels = new LinkedHashMap<>();
        levels.put(levelA, 1);
        levels.put(levelWithoutFee, 0);

        BillTuitionFeeViewModal result = service.calculateTuitionFee(request(levels, 12));

        // 小計 = 1000×1 + 單價(未設定)×0 = 1000；次數總和 1 → 折讓 0；1000 × 3 × 0.95 = 2850
        assertThat(result.tuitionFee()).isEqualByComparingTo("2850");
    }

    @Test
    @DisplayName("BR01 完整算式範例一：單價 1000、次數 1、月數 3.00 → 學費 2850、雜費 600")
    void BR01_example_price1000_count1_months3() {
        BillTuitionFeeViewModal result = service.calculateTuitionFee(request(Map.of(levelA, 1), 12));

        assertThat(result.tuitionFee()).isEqualByComparingTo("2850");
        assertThat(result.supplementFee()).isEqualByComparingTo("600");
    }

    @Test
    @DisplayName("BR01 完整算式範例二：單價 1000、次數 2、月數 3.00 → (2000−100)×3×0.95 = 5415")
    void BR01_example_price1000_count2_months3() {
        BillTuitionFeeViewModal result = service.calculateTuitionFee(request(Map.of(levelA, 2), 12));

        assertThat(result.tuitionFee()).isEqualByComparingTo("5415");
    }

    // ---- 每週堂數 ≤ 0：拒絕 ----
    @ParameterizedTest(name = "BR01 每週堂數 {0} → 拒絕")
    @ValueSource(strings = {"0", "-1"})
    void BR01_weekly_classes_not_positive_is_rejected(String weekly) {
        weeklyClasses(weekly);

        assertThatThrownBy(() -> service.calculateTuitionFee(request(Map.of(levelA, 1), 12)))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("必須大於 0");
    }

    private BillTuitionFeeCalculateModal request(Map<UUID, Integer> levels, int classes) {
        return new BillTuitionFeeCalculateModal(studentId, teachingMethodId, numbersOfWeekId, levels, classes);
    }

    private void weeklyClasses(String value) {
        NumbersOfWeek numbersOfWeek = new NumbersOfWeek();
        numbersOfWeek.setId(numbersOfWeekId);
        numbersOfWeek.setName("測試-每週" + value + "堂");
        numbersOfWeek.setValue(value);
        lenient().when(numbersOfWeekRepository.findById(numbersOfWeekId)).thenReturn(Optional.of(numbersOfWeek));
    }

    private void unitFee(UUID teacherLevelId, String fee) {
        TuitionFee tuitionFee = new TuitionFee();
        tuitionFee.setId(UUID.randomUUID());
        tuitionFee.setVersionId(versionId);
        tuitionFee.setGradeId(gradeId);
        tuitionFee.setTeachingMethodId(teachingMethodId);
        tuitionFee.setTeacherLevelId(teacherLevelId);
        tuitionFee.setFee(new BigDecimal(fee));
        lenient().when(tuitionFeeRepository.findByVersionIdAndGradeIdAndTeachingMethodIdAndTeacherLevelId(
            versionId, gradeId, teachingMethodId, teacherLevelId)).thenReturn(Optional.of(tuitionFee));
    }
}
