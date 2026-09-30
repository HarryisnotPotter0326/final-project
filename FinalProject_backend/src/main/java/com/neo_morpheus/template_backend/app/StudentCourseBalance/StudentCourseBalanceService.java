package com.neo_morpheus.template_backend.app.StudentCourseBalance;

import com.neo_morpheus.template_backend.app.Bill.BillRepository;
import com.neo_morpheus.template_backend.app.Bill.BillRefundItemRepository;
import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillItem;
import com.neo_morpheus.template_backend.app.Course.CourseAttendRepository;
import com.neo_morpheus.template_backend.app.Course.CourseRepository;
import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.Domain.StudentCourseBalance;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.Duration;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class StudentCourseBalanceService {

    private static final String CLASS_HOURS_MASTER_DATA_NAME = "CLASS_HOURS";
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    private final StudentCourseBalanceRepository studentCourseBalanceRepository;
    private final BillRepository billRepository;
    private final BillRefundItemRepository billRefundItemRepository;
    private final CourseRepository courseRepository;
    private final CourseAttendRepository courseAttendRepository;
    private final StudentRepository studentRepository;
    private final MasterDataRepository masterDataRepository;
    private final UuidRetryExecutor uuidRetryExecutor;

    public StudentCourseBalanceService(
        StudentCourseBalanceRepository studentCourseBalanceRepository,
        BillRepository billRepository,
        BillRefundItemRepository billRefundItemRepository,
        CourseRepository courseRepository,
        CourseAttendRepository courseAttendRepository,
        StudentRepository studentRepository,
        MasterDataRepository masterDataRepository,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.studentCourseBalanceRepository = studentCourseBalanceRepository;
        this.billRepository = billRepository;
        this.billRefundItemRepository = billRefundItemRepository;
        this.courseRepository = courseRepository;
        this.courseAttendRepository = courseAttendRepository;
        this.studentRepository = studentRepository;
        this.masterDataRepository = masterDataRepository;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public void syncForBill(Bill previousBill, Bill currentBill) {
        Set<BalanceKey> impactedKeys = new LinkedHashSet<>();
        collectBillImpactKeys(previousBill, impactedKeys);
        collectBillImpactKeys(currentBill, impactedKeys);
        recalculateBalances(impactedKeys);
    }

    @Transactional
    public void reverseForBill(Bill bill) {
        Set<BalanceKey> impactedKeys = new LinkedHashSet<>();
        collectBillImpactKeys(bill, impactedKeys);
        recalculateBalances(impactedKeys);
    }

    @Transactional
    public void syncForCourseAttend(UUID studentId, UUID subjectId, UUID teachingMethodId) {
        recalculateBalances(Set.of(new BalanceKey(studentId, subjectId, teachingMethodId)));
    }

    /** The caller holds the student row lock until its course transaction commits. */
    public void requireSchedulingHours(UUID studentId, UUID subjectId, UUID teachingMethodId,
                                       LocalTime startTime, LocalTime endTime, UUID excludedCourseId) {
        BigDecimal requested = BigDecimal.valueOf(Duration.between(startTime, endTime).toMinutes());
        BigDecimal available = availableSchedulingMinutes(studentId, subjectId, teachingMethodId, excludedCourseId);
        if (available.compareTo(requested) < 0) {
            throw new IllegalArgumentException("已付款課程額度不足：可排 "
                + available.max(ZERO).divide(BigDecimal.valueOf(60), 2, RoundingMode.HALF_UP)
                + " 小時，需 " + requested.divide(BigDecimal.valueOf(60), 2, RoundingMode.HALF_UP) + " 小時。");
        }
    }

    private BigDecimal availableSchedulingMinutes(UUID studentId, UUID subjectId, UUID teachingMethodId, UUID excludedCourseId) {
        StudentCourseBalanceSnapshot snapshot = calculateSnapshot(
            new BalanceKey(studentId, subjectId, teachingMethodId), resolveClassHours());
        BigDecimal available = snapshot.purchasedHours().subtract(snapshot.consumedHours())
            .multiply(BigDecimal.valueOf(60));
        for (CourseAttend attend : courseAttendRepository.findStudentReservations(studentId, subjectId, teachingMethodId)) {
            BigDecimal registered = attend.getRegisteredHours() == null ? ZERO : attend.getRegisteredHours();
            if (excludedCourseId != null && excludedCourseId.equals(attend.getCourseId())) {
                available = available.add(registered.multiply(BigDecimal.valueOf(60)));
                continue;
            }
            Course course = courseRepository.findById(attend.getCourseId()).orElse(null);
            if (course != null) {
                BigDecimal unregistered = BigDecimal.valueOf(Duration.between(course.getStartTime(), course.getEndTime()).toMinutes())
                    .subtract(registered.multiply(BigDecimal.valueOf(60))).max(ZERO);
                available = available.subtract(unregistered);
            }
        }
        return available;
    }

    @Transactional
    public List<AlertMessageView> listAlertCandidates(Set<UUID> manageableDeptIds) {
        List<StudentCourseBalance> balances = studentCourseBalanceRepository.findPositiveBalancesByDeptIds(manageableDeptIds, ZERO);
        if (balances.isEmpty()) {
            return List.of();
        }

        Set<UUID> studentIds = new LinkedHashSet<>();
        Set<UUID> subjectIds = new LinkedHashSet<>();
        Set<UUID> teachingMethodIds = new LinkedHashSet<>();
        Set<UUID> numbersOfWeekIds = new LinkedHashSet<>();
        for (StudentCourseBalance balance : balances) {
            studentIds.add(balance.getStudentId());
            subjectIds.add(balance.getSubjectId());
            teachingMethodIds.add(balance.getTeachingMethodId());
            if (balance.getLatestNumbersOfWeekId() != null) {
                numbersOfWeekIds.add(balance.getLatestNumbersOfWeekId());
            }
        }

        Map<UUID, String> studentNameMap = new LinkedHashMap<>();
        studentRepository.findAllById(studentIds).forEach(student -> studentNameMap.put(student.getId(), student.getName()));

        LocalDate today = LocalDate.now();
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(java.time.DayOfWeek.MONDAY));
        LocalDate weekEnd = today.with(TemporalAdjusters.nextOrSame(java.time.DayOfWeek.SUNDAY));
        Set<BalanceKey> scheduledThisWeek = loadScheduledThisWeekKeys(studentIds, weekStart, weekEnd);

        List<AlertMessageView> result = new ArrayList<>();
        for (StudentCourseBalance balance : balances) {
            BalanceKey key = new BalanceKey(balance.getStudentId(), balance.getSubjectId(), balance.getTeachingMethodId());
            if (scheduledThisWeek.contains(key)) {
                continue;
            }

            result.add(new AlertMessageView(
                balance.getStudentId(),
                studentNameMap.get(balance.getStudentId()),
                balance.getSubjectId(),
                balance.getTeachingMethodId(),
                balance.getLatestNumbersOfWeekId()
            ));
        }
        return result;
    }

    @Transactional
    public List<SelectionView> listAvailableStudentSelections(Set<UUID> manageableDeptIds, UUID subjectId, UUID teachingMethodId) {
        return studentCourseBalanceRepository.findPositiveBalancesByDeptIdsAndCourseType(
                manageableDeptIds,
                subjectId,
                teachingMethodId,
                ZERO
            ).stream()
            .filter(balance -> availableSchedulingMinutes(balance.getStudentId(), subjectId, teachingMethodId, null).compareTo(ZERO) > 0)
            .map(balance -> studentRepository.findById(balance.getStudentId()).orElse(null))
            .filter(student -> student != null)
            .map(student -> new SelectionView(student.getId(), student.getName()))
            .toList();
    }

    private void recalculateBalances(Set<BalanceKey> keys) {
        if (keys.isEmpty()) {
            return;
        }

        BigDecimal classHours = resolveClassHours();
        for (BalanceKey key : keys) {
            StudentCourseBalanceSnapshot snapshot = calculateSnapshot(key, classHours);
            if (snapshot.remainingHours().compareTo(ZERO) <= 0 && snapshot.purchasedHours().compareTo(ZERO) <= 0) {
                studentCourseBalanceRepository.deleteByStudentIdAndSubjectIdAndTeachingMethodId(
                    key.studentId(),
                    key.subjectId(),
                    key.teachingMethodId()
                );
                continue;
            }

            StudentCourseBalance balance = studentCourseBalanceRepository.findByStudentIdAndSubjectIdAndTeachingMethodId(
                    key.studentId(),
                    key.subjectId(),
                    key.teachingMethodId()
                )
                .orElseGet(() -> createNewBalance(key));
            balance.setLatestNumbersOfWeekId(snapshot.latestNumbersOfWeekId());
            balance.setPurchasedHours(snapshot.purchasedHours());
            balance.setConsumedHours(snapshot.consumedHours());
            balance.setRemainingHours(snapshot.remainingHours());
            studentCourseBalanceRepository.save(balance);
        }
    }

    private StudentCourseBalanceSnapshot calculateSnapshot(BalanceKey key, BigDecimal classHours) {
        List<Bill> paidBills = billRepository.findByStudentIdAndStatus(key.studentId(), Bill.BillStatus.已繳費);
        BigDecimal purchasedHours = ZERO;
        UUID latestNumbersOfWeekId = null;
        List<BillItemPurchase> purchases = new ArrayList<>();

        for (Bill bill : paidBills) {
            if (bill.getItems() == null) {
                continue;
            }
            for (BillItem item : bill.getItems()) {
                if (!key.subjectId().equals(item.getSubject()) || !key.teachingMethodId().equals(item.getTeachingMethod())) {
                    continue;
                }
                if (item.getNumberOfClasses() == null || item.getNumberOfClasses() <= 0) {
                    continue;
                }

                BigDecimal hours = normalizeHours(classHours.multiply(BigDecimal.valueOf(item.getNumberOfClasses())));
                purchasedHours = normalizeHours(purchasedHours.add(hours));
                purchases.add(new BillItemPurchase(item.getNumbersOfWeek(), hours, bill.getCreatedAt(), item.getId()));
            }
        }

        purchases.sort(Comparator
            .comparing(BillItemPurchase::createdAt, Comparator.nullsLast(Comparator.naturalOrder()))
            .thenComparing(BillItemPurchase::billItemId, Comparator.nullsLast(Comparator.naturalOrder())));
        if (!purchases.isEmpty()) {
            latestNumbersOfWeekId = purchases.get(purchases.size() - 1).numbersOfWeekId();
        }

        BigDecimal refundedHours = normalizeHours(billRefundItemRepository.sumRefundHoursByStudentAndCourseType(
            key.studentId(),
            key.subjectId(),
            key.teachingMethodId()
        ));
        purchasedHours = normalizeHours(purchasedHours.subtract(refundedHours));
        if (purchasedHours.compareTo(ZERO) < 0) {
            purchasedHours = ZERO;
        }

        BigDecimal consumedHours = ZERO;
        for (CourseAttend attend : courseAttendRepository.findRegisteredStudentAttendsByStudentsAndCourseType(
            Set.of(key.studentId()),
            key.subjectId(),
            key.teachingMethodId()
        )) {
            consumedHours = normalizeHours(consumedHours.add(attend.getRegisteredHours()));
        }

        BigDecimal remainingHours = normalizeHours(purchasedHours.subtract(consumedHours));
        if (remainingHours.compareTo(ZERO) < 0) {
            remainingHours = ZERO;
        }

        return new StudentCourseBalanceSnapshot(
            latestNumbersOfWeekId,
            purchasedHours,
            consumedHours,
            remainingHours
        );
    }

    private StudentCourseBalance createNewBalance(BalanceKey key) {
        return uuidRetryExecutor.executeWithUuid(id -> {
            StudentCourseBalance balance = new StudentCourseBalance();
            balance.setId(id);
            balance.setStudentId(key.studentId());
            balance.setSubjectId(key.subjectId());
            balance.setTeachingMethodId(key.teachingMethodId());
            balance.setPurchasedHours(ZERO);
            balance.setConsumedHours(ZERO);
            balance.setRemainingHours(ZERO);
            return balance;
        });
    }

    private void collectBillImpactKeys(Bill bill, Set<BalanceKey> impactedKeys) {
        if (bill == null || bill.getStudent() == null || bill.getStudent().getId() == null || bill.getItems() == null) {
            return;
        }
        UUID studentId = bill.getStudent().getId();
        for (BillItem item : bill.getItems()) {
            if (item.getSubject() == null || item.getTeachingMethod() == null) {
                continue;
            }
            impactedKeys.add(new BalanceKey(studentId, item.getSubject(), item.getTeachingMethod()));
        }
    }

    private Set<BalanceKey> loadScheduledThisWeekKeys(Set<UUID> studentIds, LocalDate weekStart, LocalDate weekEnd) {
        List<CourseAttend> attends = courseAttendRepository.findStudentAttendsByStudentIdsAndCourseDateBetween(studentIds, weekStart, weekEnd);
        if (attends.isEmpty()) {
            return Set.of();
        }

        Map<UUID, Course> courseMap = courseRepository.findAllById(
            attends.stream().map(CourseAttend::getCourseId).collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new))
        ).stream().collect(java.util.stream.Collectors.toMap(Course::getId, course -> course));

        Set<BalanceKey> result = new LinkedHashSet<>();
        for (CourseAttend attend : attends) {
            Course course = courseMap.get(attend.getCourseId());
            if (course == null) {
                continue;
            }
            result.add(new BalanceKey(attend.getPersonId(), course.getSubjectId(), course.getTeachingMethodId()));
        }
        return result;
    }

    private BigDecimal resolveClassHours() {
        String rawValue = masterDataRepository.findByName(CLASS_HOURS_MASTER_DATA_NAME)
            .map(masterData -> masterData.getValue())
            .orElseThrow(() -> new EntityNotFoundException("找不到 Master data，name=" + CLASS_HOURS_MASTER_DATA_NAME));

        try {
            BigDecimal classHours = new BigDecimal(rawValue);
            if (classHours.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalStateException("CLASS_HOURS 必須大於 0，目前值為 " + rawValue);
            }
            return normalizeHours(classHours);
        } catch (NumberFormatException ex) {
            throw new IllegalStateException("CLASS_HOURS 不是有效數字，目前值為 " + rawValue, ex);
        }
    }

    private BigDecimal normalizeHours(BigDecimal value) {
        BigDecimal normalized = value == null ? BigDecimal.ZERO : value;
        return normalized.setScale(2, RoundingMode.HALF_UP);
    }

    private record BalanceKey(
        UUID studentId,
        UUID subjectId,
        UUID teachingMethodId
    ) {}

    private record BillItemPurchase(
        UUID numbersOfWeekId,
        BigDecimal hours,
        java.time.LocalDateTime createdAt,
        UUID billItemId
    ) {}

    private record StudentCourseBalanceSnapshot(
        UUID latestNumbersOfWeekId,
        BigDecimal purchasedHours,
        BigDecimal consumedHours,
        BigDecimal remainingHours
    ) {}

    public record AlertMessageView(
        UUID studentId,
        String studentName,
        UUID subjectId,
        UUID teachingMethodId,
        UUID latestNumbersOfWeekId
    ) {}
}
