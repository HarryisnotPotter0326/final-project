package com.neo_morpheus.template_backend.app.Bill;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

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
import java.math.RoundingMode;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import net.jqwik.api.Example;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.constraints.IntRange;
import net.jqwik.api.lifecycle.AfterTry;

/**
 * T-03 Property-based：BR-01 學費試算。
 *
 * <p>性質一律依任務書第 4 節的規則描述：
 * <ul>
 *   <li>折扣率只可能是 1、0.95、0.9，且隨月數增加不會變大</li>
 *   <li>雜費恆等於月數 × 200</li>
 *   <li>學費＝（小計 − 折讓）× 月數 × 折扣率（以測試自己依規則計算的 oracle 比對）</li>
 * </ul>
 * 「學費是否可能為負數」以範例記錄在規則疑義，不當成缺陷。
 */
class BillTuitionFeePropertyTest {
    private static final BigDecimal UNIT_DISCOUNT = new BigDecimal("100");
    private static final BigDecimal SUPPLEMENT_PER_MONTH = new BigDecimal("200");

    private final UUID deptId = UUID.randomUUID();
    private final UUID studentId = UUID.randomUUID();
    private final UUID gradeId = UUID.randomUUID();
    private final UUID versionId = UUID.randomUUID();
    private final UUID methodId = UUID.randomUUID();
    private final UUID weekId = UUID.randomUUID();
    private final UUID levelId = UUID.randomUUID();
    private final NumbersOfWeekRepository weeks = mock(NumbersOfWeekRepository.class);
    private final TuitionFeeRepository fees = mock(TuitionFeeRepository.class);
    private final BillService service;

    BillTuitionFeePropertyTest() {
        StudentRepository students = mock(StudentRepository.class);
        TuitionFeeVersionService versions = mock(TuitionFeeVersionService.class);
        Student student = new Student();
        student.setId(studentId);
        student.setGradeId(gradeId);
        student.setDeptId(deptId);
        student.setTuitionFeeVersionId(versionId);
        when(students.findByIdAndDeptIdIn(studentId, Set.of(deptId))).thenReturn(Optional.of(student));
        when(versions.resolveBillVersion(any())).thenReturn(versionId);
        service = new BillService(mock(BillRepository.class), mock(GradeRepository.class),
            mock(MasterDataRepository.class), students, mock(SubjectService.class), mock(TeachingMethodService.class),
            mock(TeacherLevelRepository.class), fees, weeks, mock(BillHistoryRepository.class),
            mock(BillRefundRepository.class), mock(BillRefundItemRepository.class), mock(BillMapper.class),
            mock(StudentCourseBalanceService.class), mock(StudentCourseBalanceRepository.class),
            mock(StudentClassBalanceLedgerService.class), mock(CurriculumMemberRepository.class), versions,
            mock(UuidRetryExecutor.class));
    }

    @AfterTry
    void clearScope() {
        DeptScopeContext.clear();
    }

    @Property(tries = 300)
    void BR01_tuition_and_supplement_follow_rule_formula(
        @ForAll @IntRange(min = 1, max = 7) int weekly,
        @ForAll @IntRange(min = 1, max = 240) int classes,
        @ForAll @IntRange(min = 1, max = 60) int feeHundreds,
        @ForAll @IntRange(min = 1, max = 5) int count
    ) {
        BigDecimal unitFee = BigDecimal.valueOf(feeHundreds * 100L);
        BillTuitionFeeViewModal result = calculate(weekly, classes, unitFee, count);

        BigDecimal months = ruleMonths(classes, weekly);
        BigDecimal expectedTuition = unitFee.multiply(BigDecimal.valueOf(count))
            .subtract(UNIT_DISCOUNT.multiply(BigDecimal.valueOf(count - 1L)))
            .multiply(months).multiply(ruleRate(months));
        assertThat(result.tuitionFee()).isEqualByComparingTo(expectedTuition);
        // 雜費恆等於月數 × 200
        assertThat(result.supplementFee()).isEqualByComparingTo(months.multiply(SUPPLEMENT_PER_MONTH));
    }

    @Property(tries = 300)
    void BR01_discount_rate_is_one_of_three_values_and_never_increases_with_months(
        @ForAll @IntRange(min = 1, max = 7) int weekly,
        @ForAll @IntRange(min = 1, max = 239) int classes,
        @ForAll @IntRange(min = 1, max = 60) int extraClasses
    ) {
        // count = 1 時折讓為 0：折扣率 = 學費 ÷（單價 × 月數）
        BigDecimal unitFee = new BigDecimal("1000");
        BigDecimal rateA = observedRate(weekly, classes, unitFee);
        BigDecimal rateB = observedRate(weekly, classes + extraClasses, unitFee);

        assertThat(Set.of(new BigDecimal("1.00"), new BigDecimal("0.95"), new BigDecimal("0.90")))
            .anyMatch(rate -> rate.compareTo(rateA) == 0);
        assertThat(Set.of(new BigDecimal("1.00"), new BigDecimal("0.95"), new BigDecimal("0.90")))
            .anyMatch(rate -> rate.compareTo(rateB) == 0);
        // 堂數較多 → 月數不會較少 → 折扣率不會變大
        assertThat(rateB.compareTo(rateA)).isLessThanOrEqualTo(0);
    }

    @Example
    void BR01_Q_tuition_can_be_negative_when_teacher_count_discount_exceeds_subtotal() {
        // 規則疑義：單價 50、次數 3 → 小計 150，折讓 100×(3−1)=200 → (150−200)×3.00×0.95 = −142.5
        // 規則沒有寫「學費下限為 0」，依規則算式結果為負數；記在規則疑義，不當成缺陷。
        BillTuitionFeeViewModal result = calculate(1, 12, new BigDecimal("50"), 3);

        assertThat(result.tuitionFee()).isEqualByComparingTo("-142.5");
    }

    private BigDecimal observedRate(int weekly, int classes, BigDecimal unitFee) {
        BillTuitionFeeViewModal result = calculate(weekly, classes, unitFee, 1);
        BigDecimal months = ruleMonths(classes, weekly);
        return result.tuitionFee().divide(unitFee.multiply(months), 4, RoundingMode.HALF_UP);
    }

    private BillTuitionFeeViewModal calculate(int weekly, int classes, BigDecimal unitFee, int count) {
        DeptScopeContext.setDeptIds(Set.of(deptId));
        NumbersOfWeek numbersOfWeek = new NumbersOfWeek();
        numbersOfWeek.setId(weekId);
        numbersOfWeek.setValue(Integer.toString(weekly));
        when(weeks.findById(weekId)).thenReturn(Optional.of(numbersOfWeek));
        TuitionFee fee = new TuitionFee();
        fee.setFee(unitFee);
        when(fees.findByVersionIdAndGradeIdAndTeachingMethodIdAndTeacherLevelId(versionId, gradeId, methodId, levelId))
            .thenReturn(Optional.of(fee));
        return service.calculateTuitionFee(new BillTuitionFeeCalculateModal(
            studentId, methodId, weekId, Map.of(levelId, count), classes));
    }

    /** BR-01：月數＝堂數 ÷ 每週堂數 ÷ 4，每次除法四捨五入到小數 2 位。 */
    private static BigDecimal ruleMonths(int classes, int weekly) {
        return BigDecimal.valueOf(classes)
            .divide(BigDecimal.valueOf(weekly), 2, RoundingMode.HALF_UP)
            .divide(BigDecimal.valueOf(4), 2, RoundingMode.HALF_UP);
    }

    /** BR-01：依月數整數部分：&lt; 3 → 1；3～5 → 0.95；≥ 6 → 0.9。 */
    private static BigDecimal ruleRate(BigDecimal months) {
        int whole = months.intValue();
        if (whole >= 6) {
            return new BigDecimal("0.9");
        }
        if (whole >= 3) {
            return new BigDecimal("0.95");
        }
        return BigDecimal.ONE;
    }
}
