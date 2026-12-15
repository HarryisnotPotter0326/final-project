package com.neo_morpheus.template_backend.app.Statistic;

import com.neo_morpheus.template_backend.app.Bill.BillRepository;
import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Course.CourseRepository;
import com.neo_morpheus.template_backend.app.Statistic.Domain.Dto.StatisticMonthlyCountViewModal;
import com.neo_morpheus.template_backend.app.Statistic.Domain.Dto.StatisticMonthlyRevenueViewModal;
import com.neo_morpheus.template_backend.app.Statistic.Domain.Dto.StatisticSummaryViewModal;
import com.neo_morpheus.template_backend.app.Statistic.Domain.Dto.StatisticViewModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class StatisticService {

    private static final DateTimeFormatter YEAR_MONTH_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM");
    private static final DateTimeFormatter MONTH_LABEL_FORMATTER = DateTimeFormatter.ofPattern("yyyy/MM");

    private final BillRepository billRepository;
    private final StudentRepository studentRepository;
    private final CourseRepository courseRepository;

    public StatisticService(
        BillRepository billRepository,
        StudentRepository studentRepository,
        CourseRepository courseRepository
    ) {
        this.billRepository = billRepository;
        this.studentRepository = studentRepository;
        this.courseRepository = courseRepository;
    }

    @Transactional
    public StatisticViewModal get() {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        YearMonth currentMonth = YearMonth.now();
        YearMonth rangeStart = currentMonth.minusMonths(11);

        StatisticSummaryViewModal summary = buildSummary(currentMonth, manageableDeptIds);

        return new StatisticViewModal(
            formatYearMonth(rangeStart),
            formatYearMonth(currentMonth),
            summary,
            buildMonthlyStudentCounts(rangeStart, currentMonth, manageableDeptIds),
            buildMonthlyRevenues(rangeStart, currentMonth, manageableDeptIds)
        );
    }

    private StatisticSummaryViewModal buildSummary(YearMonth currentMonth, Set<UUID> manageableDeptIds) {
        LocalDateTime monthStart = currentMonth.atDay(1).atStartOfDay();
        LocalDateTime nextMonthStart = currentMonth.plusMonths(1).atDay(1).atStartOfDay();
        LocalDate registerMonthStart = currentMonth.atDay(1);
        LocalDate nextRegisterMonthStart = currentMonth.plusMonths(1).atDay(1);

        BigDecimal monthlyRevenue = sumPaidRevenue(manageableDeptIds, monthStart, nextMonthStart);
        long monthlyNewStudentCount = countStudentsByRegisterDate(
            manageableDeptIds,
            registerMonthStart,
            nextRegisterMonthStart
        );
        long monthlyPaidBillCount = countPaidBills(manageableDeptIds, monthStart, nextMonthStart);
        long monthlyUnpaidBillCount = countUnpaidBillsCreatedBetween(manageableDeptIds, monthStart, nextMonthStart);
        // UC-18 分部待辦統計（DEF-10）
        LocalDateTime now = LocalDateTime.now();
        long pendingAttendanceCount = courseRepository.countPendingAttendance(
            manageableDeptIds, now.toLocalDate(), now.toLocalTime());
        long overdueUnpaidBillCount = countOverdueUnpaidBills(manageableDeptIds, now);

        return new StatisticSummaryViewModal(
            monthlyRevenue,
            monthlyNewStudentCount,
            monthlyPaidBillCount,
            monthlyUnpaidBillCount,
            pendingAttendanceCount,
            overdueUnpaidBillCount
        );
    }

    private List<StatisticMonthlyCountViewModal> buildMonthlyStudentCounts(
        YearMonth rangeStart,
        YearMonth rangeEnd,
        Set<UUID> manageableDeptIds
    ) {
        List<StatisticMonthlyCountViewModal> data = new ArrayList<>();
        for (YearMonth yearMonth = rangeStart; !yearMonth.isAfter(rangeEnd); yearMonth = yearMonth.plusMonths(1)) {
            long count = countStudentsRegisteredBefore(
                manageableDeptIds,
                yearMonth.plusMonths(1).atDay(1)
            );
            data.add(new StatisticMonthlyCountViewModal(
                yearMonth.getYear(),
                yearMonth.getMonthValue(),
                formatYearMonth(yearMonth),
                formatMonthLabel(yearMonth),
                count
            ));
        }
        return data;
    }

    private List<StatisticMonthlyRevenueViewModal> buildMonthlyRevenues(
        YearMonth rangeStart,
        YearMonth rangeEnd,
        Set<UUID> manageableDeptIds
    ) {
        List<StatisticMonthlyRevenueViewModal> data = new ArrayList<>();
        for (YearMonth yearMonth = rangeStart; !yearMonth.isAfter(rangeEnd); yearMonth = yearMonth.plusMonths(1)) {
            BigDecimal revenue = sumPaidRevenue(
                manageableDeptIds,
                yearMonth.atDay(1).atStartOfDay(),
                yearMonth.plusMonths(1).atDay(1).atStartOfDay()
            );
            data.add(new StatisticMonthlyRevenueViewModal(
                yearMonth.getYear(),
                yearMonth.getMonthValue(),
                formatYearMonth(yearMonth),
                formatMonthLabel(yearMonth),
                revenue
            ));
        }
        return data;
    }

    private long countStudentsByRegisterDate(
        Set<UUID> manageableDeptIds,
        LocalDate fromInclusive,
        LocalDate toExclusive
    ) {
        Specification<Student> spec = Specification.where(studentDeptIn(manageableDeptIds))
            .and(registerDateBetween(fromInclusive, toExclusive));
        return studentRepository.count(spec);
    }

    private long countStudentsRegisteredBefore(
        Set<UUID> manageableDeptIds,
        LocalDate toExclusive
    ) {
        Specification<Student> spec = Specification.where(studentDeptIn(manageableDeptIds))
            .and(registerDateBefore(toExclusive));
        return studentRepository.count(spec);
    }

    private long countPaidBills(
        Set<UUID> manageableDeptIds,
        LocalDateTime fromInclusive,
        LocalDateTime toExclusive
    ) {
        Specification<Bill> spec = Specification.where(billStudentDeptIn(manageableDeptIds))
            .and(billStatus(Bill.BillStatus.已繳費))
            .and(paymentTimeBetween(fromInclusive, toExclusive));
        return billRepository.count(spec);
    }

    private long countUnpaidBillsCreatedBetween(
        Set<UUID> manageableDeptIds,
        LocalDateTime fromInclusive,
        LocalDateTime toExclusive
    ) {
        Specification<Bill> spec = Specification.where(billStudentDeptIn(manageableDeptIds))
            .and(billStatus(Bill.BillStatus.未繳費))
            .and(createdAtBetween(fromInclusive, toExclusive));
        return billRepository.count(spec);
    }

    /** 過期尚未繳：未繳費且繳費期限已過，與繳費儀表板之「已過期」相同 */
    private long countOverdueUnpaidBills(Set<UUID> manageableDeptIds, LocalDateTime now) {
        Specification<Bill> spec = Specification.where(billStudentDeptIn(manageableDeptIds))
            .and(billStatus(Bill.BillStatus.未繳費))
            .and((root, query, cb) -> cb.lessThan(root.get("paymentDeadline"), now));
        return billRepository.count(spec);
    }

    private BigDecimal sumPaidRevenue(
        Set<UUID> manageableDeptIds,
        LocalDateTime fromInclusive,
        LocalDateTime toExclusive
    ) {
        Specification<Bill> spec = Specification.where(billStudentDeptIn(manageableDeptIds))
            .and(billStatus(Bill.BillStatus.已繳費))
            .and(paymentTimeBetween(fromInclusive, toExclusive));

        return billRepository.findAll(spec).stream()
            .map(Bill::getTotalFee)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private Specification<Student> studentDeptIn(Set<UUID> manageableDeptIds) {
        return (root, query, cb) -> root.get("deptId").in(manageableDeptIds);
    }

    private Specification<Student> registerDateBetween(LocalDate fromInclusive, LocalDate toExclusive) {
        LocalDateTime createdAtFromInclusive = fromInclusive.atStartOfDay();
        LocalDateTime createdAtToExclusive = toExclusive.atStartOfDay();

        return (root, query, cb) -> cb.or(
            cb.and(
                cb.isNotNull(root.get("registerDate")),
                cb.greaterThanOrEqualTo(root.get("registerDate"), fromInclusive),
                cb.lessThan(root.get("registerDate"), toExclusive)
            ),
            cb.and(
                cb.isNull(root.get("registerDate")),
                cb.greaterThanOrEqualTo(root.get("createdAt"), createdAtFromInclusive),
                cb.lessThan(root.get("createdAt"), createdAtToExclusive)
            )
        );
    }

    private Specification<Student> registerDateBefore(LocalDate toExclusive) {
        LocalDateTime createdAtToExclusive = toExclusive.atStartOfDay();

        return (root, query, cb) -> cb.or(
            cb.and(
                cb.isNotNull(root.get("registerDate")),
                cb.lessThan(root.get("registerDate"), toExclusive)
            ),
            cb.and(
                cb.isNull(root.get("registerDate")),
                cb.lessThan(root.get("createdAt"), createdAtToExclusive)
            )
        );
    }

    private Specification<Bill> billStudentDeptIn(Set<UUID> manageableDeptIds) {
        return (root, query, cb) -> root.join("student").get("deptId").in(manageableDeptIds);
    }

    private Specification<Bill> billStatus(Bill.BillStatus status) {
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    private Specification<Bill> paymentTimeBetween(LocalDateTime fromInclusive, LocalDateTime toExclusive) {
        return (root, query, cb) -> cb.and(
            cb.greaterThanOrEqualTo(root.get("paymentTime"), fromInclusive),
            cb.lessThan(root.get("paymentTime"), toExclusive)
        );
    }

    private Specification<Bill> createdAtBetween(LocalDateTime fromInclusive, LocalDateTime toExclusive) {
        return (root, query, cb) -> cb.and(
            cb.greaterThanOrEqualTo(root.get("createdAt"), fromInclusive),
            cb.lessThan(root.get("createdAt"), toExclusive)
        );
    }

    private Set<UUID> requireManageableDeptIds() {
        Set<UUID> manageableDeptIds = DeptScopeContext.getDeptIds();
        if (manageableDeptIds.isEmpty()) {
            throw new SecurityException("目前角色沒有可管理的分部。");
        }
        return manageableDeptIds;
    }

    private String formatYearMonth(YearMonth yearMonth) {
        return YEAR_MONTH_FORMATTER.format(yearMonth);
    }

    private String formatMonthLabel(YearMonth yearMonth) {
        return MONTH_LABEL_FORMATTER.format(yearMonth);
    }
}
