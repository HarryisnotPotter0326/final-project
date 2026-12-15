package com.neo_morpheus.template_backend.app.StudentClassBalanceLedger;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillItem;
import com.neo_morpheus.template_backend.app.Bill.Domain.Refund.BillRefund;
import com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain.StudentClassBalanceLedger;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain.StudentClassBalanceLedger.SourceType;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class StudentClassBalanceLedgerService {

    private static final String CLASS_HOURS_MASTER_DATA_NAME = "CLASS_HOURS";
    private static final int HOURS_SCALE = 2;

    private final StudentClassBalanceLedgerRepository ledgerRepository;
    private final StudentRepository studentRepository;
    private final MasterDataRepository masterDataRepository;
    private final UuidRetryExecutor uuidRetryExecutor;

    public StudentClassBalanceLedgerService(
        StudentClassBalanceLedgerRepository ledgerRepository,
        StudentRepository studentRepository,
        MasterDataRepository masterDataRepository,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.ledgerRepository = ledgerRepository;
        this.studentRepository = studentRepository;
        this.masterDataRepository = masterDataRepository;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public void syncBillBalance(Bill bill, int sourceVersion) {
        UUID currentStudentId = requireStudentId(bill);
        BigDecimal targetHours = calculateBillHours(bill);

        List<StudentClassBalanceLedger> existingEntries = ledgerRepository.findBySourceTypeAndSourceId(SourceType.BILL, bill.getId());
        Map<UUID, BigDecimal> appliedHoursByStudent = sumAppliedHoursByStudent(existingEntries);
        Set<UUID> impactedStudentIds = new HashSet<>(appliedHoursByStudent.keySet());
        impactedStudentIds.add(currentStudentId);

        for (Map.Entry<UUID, BigDecimal> entry : appliedHoursByStudent.entrySet()) {
            UUID studentId = entry.getKey();
            BigDecimal appliedHours = normalizeHours(entry.getValue());
            if (!studentId.equals(currentStudentId) && !isZero(appliedHours)) {
                appendEntry(SourceType.BILL, studentId, bill.getId(), sourceVersion, appliedHours.negate(), "Bill reassigned to another student.");
            }
        }

        BigDecimal currentAppliedHours = normalizeHours(appliedHoursByStudent.getOrDefault(currentStudentId, BigDecimal.ZERO));
        BigDecimal deltaHours = normalizeHours(targetHours.subtract(currentAppliedHours));
        if (!isZero(deltaHours)) {
            appendEntry(SourceType.BILL, currentStudentId, bill.getId(), sourceVersion, deltaHours, "Bill class hours synchronized.");
        }

        recalculateStudents(impactedStudentIds);
    }

    @Transactional
    public void reverseBillBalance(Bill bill, int sourceVersion) {
        List<StudentClassBalanceLedger> existingEntries = ledgerRepository.findBySourceTypeAndSourceId(SourceType.BILL, bill.getId());
        Map<UUID, BigDecimal> appliedHoursByStudent = sumAppliedHoursByStudent(existingEntries);
        Set<UUID> impactedStudentIds = new HashSet<>(appliedHoursByStudent.keySet());

        for (Map.Entry<UUID, BigDecimal> entry : appliedHoursByStudent.entrySet()) {
            BigDecimal appliedHours = normalizeHours(entry.getValue());
            if (!isZero(appliedHours)) {
                appendEntry(SourceType.BILL, entry.getKey(), bill.getId(), sourceVersion, appliedHours.negate(), "Bill deleted, class hours reverted.");
            }
        }

        recalculateStudents(impactedStudentIds);
    }

    @Transactional
    public void syncRefundBalance(BillRefund refund) {
        BigDecimal targetHours = normalizeHours(refund.getRefundTotalHours()).negate();
        BigDecimal appliedHours = normalizeHours(ledgerRepository.findBySourceTypeAndSourceId(SourceType.REFUND, refund.getId()).stream()
            .map(StudentClassBalanceLedger::getDeltaHours)
            .reduce(BigDecimal.ZERO, BigDecimal::add));

        BigDecimal deltaHours = normalizeHours(targetHours.subtract(appliedHours));
        if (!isZero(deltaHours)) {
            appendEntry(
                SourceType.REFUND,
                refund.getStudentId(),
                refund.getId(),
                resolveNextSourceVersion(SourceType.REFUND, refund.getId()),
                deltaHours,
                "Bill refund synchronized."
            );
            recalculateStudents(Set.of(refund.getStudentId()));
        }
    }

    @Transactional
    public void syncCourseAttendBalance(CourseAttend attend, UUID studentId, int sourceVersion) {
        BigDecimal targetHours = normalizeHours(attend.getRegisteredHours()).negate();
        BigDecimal appliedHours = normalizeHours(ledgerRepository.findBySourceTypeAndSourceId(SourceType.COURSE_ATTEND, attend.getId()).stream()
            .map(StudentClassBalanceLedger::getDeltaHours)
            .reduce(BigDecimal.ZERO, BigDecimal::add));

        BigDecimal deltaHours = normalizeHours(targetHours.subtract(appliedHours));
        if (!isZero(deltaHours)) {
            appendEntry(SourceType.COURSE_ATTEND, studentId, attend.getId(), sourceVersion, deltaHours, "Course attendance hours synchronized.");
            recalculateStudents(Set.of(studentId));
        }
    }

    @Transactional
    public void reverseCourseAttendBalance(CourseAttend attend, UUID studentId, int sourceVersion) {
        BigDecimal appliedHours = normalizeHours(ledgerRepository.findBySourceTypeAndSourceId(SourceType.COURSE_ATTEND, attend.getId()).stream()
            .map(StudentClassBalanceLedger::getDeltaHours)
            .reduce(BigDecimal.ZERO, BigDecimal::add));

        if (!isZero(appliedHours)) {
            appendEntry(SourceType.COURSE_ATTEND, studentId, attend.getId(), sourceVersion, appliedHours.negate(), "Course attendance removed, class hours reverted.");
            recalculateStudents(Set.of(studentId));
        }
    }

    public int resolveNextSourceVersion(SourceType sourceType, UUID sourceId) {
        return (int) ledgerRepository.countBySourceTypeAndSourceId(sourceType, sourceId) + 1;
    }

    private UUID requireStudentId(Bill bill) {
        if (bill.getStudent() == null || bill.getStudent().getId() == null) {
            throw new IllegalStateException("帳單缺少學生資料，無法同步剩餘時數。billId=" + bill.getId());
        }
        return bill.getStudent().getId();
    }

    private BigDecimal calculateBillHours(Bill bill) {
        if (bill.getStatus() != Bill.BillStatus.已繳費) {
            return BigDecimal.ZERO.setScale(HOURS_SCALE, RoundingMode.HALF_UP);
        }

        int totalClasses = bill.getItems() == null
            ? 0
            : bill.getItems().stream()
                .map(BillItem::getNumberOfClasses)
                .filter(value -> value != null && value > 0)
                .mapToInt(Integer::intValue)
                .sum();

        BigDecimal classHours = resolveClassHours();
        return normalizeHours(classHours.multiply(BigDecimal.valueOf(totalClasses)));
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

    private Map<UUID, BigDecimal> sumAppliedHoursByStudent(List<StudentClassBalanceLedger> entries) {
        Map<UUID, BigDecimal> appliedHoursByStudent = new HashMap<>();
        for (StudentClassBalanceLedger entry : entries) {
            appliedHoursByStudent.merge(
                entry.getStudentId(),
                normalizeHours(entry.getDeltaHours()),
                BigDecimal::add
            );
        }
        appliedHoursByStudent.replaceAll((studentId, hours) -> normalizeHours(hours));
        return appliedHoursByStudent;
    }

    private void appendEntry(SourceType sourceType, UUID studentId, UUID sourceId, int sourceVersion, BigDecimal deltaHours, String remark) {
        uuidRetryExecutor.executeWithUuid(id -> {
            StudentClassBalanceLedger ledger = new StudentClassBalanceLedger();
            ledger.setId(id);
            ledger.setStudentId(studentId);
            ledger.setSourceType(sourceType);
            ledger.setSourceId(sourceId);
            ledger.setSourceVersion(sourceVersion);
            ledger.setDeltaHours(normalizeHours(deltaHours));
            ledger.setRemark(remark);
            return ledgerRepository.save(ledger);
        });
    }

    private void recalculateStudents(Set<UUID> studentIds) {
        for (UUID studentId : studentIds) {
            Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new EntityNotFoundException("找不到學生，id=" + studentId));
            BigDecimal remainingHours = normalizeHours(ledgerRepository.sumDeltaHoursByStudentId(studentId));
            student.setRemainingClasses(remainingHours);
            studentRepository.save(student);
        }
    }

    private BigDecimal normalizeHours(BigDecimal value) {
        BigDecimal normalized = value == null ? BigDecimal.ZERO : value;
        return normalized.setScale(HOURS_SCALE, RoundingMode.HALF_UP);
    }

    private boolean isZero(BigDecimal value) {
        return value == null || value.compareTo(BigDecimal.ZERO) == 0;
    }
}
