package com.neo_morpheus.template_backend.app.StudentCourseBalance;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Bill.BillRefundItemRepository;
import com.neo_morpheus.template_backend.app.Bill.BillRepository;
import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillItem;
import com.neo_morpheus.template_backend.app.Course.CourseAttendRepository;
import com.neo_morpheus.template_backend.app.Course.CourseRepository;
import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend;
import com.neo_morpheus.template_backend.app.MasterData.Domain.MasterData;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain.StudentClassBalanceLedger;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerRepository;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.Domain.StudentCourseBalance;
import com.neo_morpheus.template_backend.common.AttendanceType;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * 記憶體中的 fake Repository，讓 StudentCourseBalanceService 與 StudentClassBalanceLedgerService
 * 以真實邏輯運作，測試只檢查狀態（已購、已消耗、可排、流水帳加總），不驗證呼叫次數。
 *
 * <p>每堂時數 CLASS_HOURS 固定為 1.5 小時（90 分鐘）。
 */
public final class BalanceFakes {
    public static final BigDecimal CLASS_HOURS = new BigDecimal("1.5");

    public final UUID studentId = UUID.randomUUID();
    public final UUID subjectId = UUID.randomUUID();
    public final UUID methodId = UUID.randomUUID();
    public final Student student = new Student();

    public final List<Bill> bills = new ArrayList<>();
    public final Map<UUID, Course> courses = new HashMap<>();
    public final List<CourseAttend> attends = new ArrayList<>();
    public final Map<String, StudentCourseBalance> balances = new HashMap<>();
    public final List<StudentClassBalanceLedger> ledger = new ArrayList<>();

    public final StudentCourseBalanceService balanceService;
    public final StudentClassBalanceLedgerService ledgerService;

    public BalanceFakes() {
        student.setId(studentId);
        student.setName("測試-學生");

        BillRepository billRepository = mock(BillRepository.class);
        when(billRepository.findByStudentIdAndStatus(any(), any())).thenAnswer(inv -> bills.stream()
            .filter(b -> b.getStudent().getId().equals(inv.getArgument(0)) && b.getStatus() == inv.getArgument(1))
            .toList());

        BillRefundItemRepository refunds = mock(BillRefundItemRepository.class);
        when(refunds.sumRefundHoursByStudentAndCourseType(any(), any(), any())).thenReturn(BigDecimal.ZERO);

        CourseRepository courseRepository = mock(CourseRepository.class);
        when(courseRepository.findById(any())).thenAnswer(inv -> Optional.ofNullable(courses.get(inv.<UUID>getArgument(0))));

        CourseAttendRepository attendRepository = mock(CourseAttendRepository.class);
        when(attendRepository.findStudentReservations(any(), any(), any())).thenAnswer(inv -> attends.stream()
            .filter(a -> a.getPersonId().equals(inv.getArgument(0)))
            .toList());
        when(attendRepository.findRegisteredStudentAttendsByStudentsAndCourseType(any(), any(), any()))
            .thenAnswer(inv -> attends.stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsRegistered()))
                .toList());

        StudentRepository studentRepository = mock(StudentRepository.class);
        when(studentRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(studentRepository.save(any(Student.class))).thenAnswer(inv -> inv.getArgument(0));

        MasterDataRepository masterData = mock(MasterDataRepository.class);
        MasterData classHours = new MasterData();
        classHours.setName("CLASS_HOURS");
        classHours.setValue(CLASS_HOURS.toPlainString());
        when(masterData.findByName(anyString())).thenReturn(Optional.empty());
        when(masterData.findByName("CLASS_HOURS")).thenReturn(Optional.of(classHours));

        StudentCourseBalanceRepository balanceRepository = mock(StudentCourseBalanceRepository.class);
        when(balanceRepository.findByStudentIdAndSubjectIdAndTeachingMethodId(any(), any(), any()))
            .thenAnswer(inv -> Optional.ofNullable(balances.get(key(inv.getArgument(0), inv.getArgument(1), inv.getArgument(2)))));
        when(balanceRepository.save(any(StudentCourseBalance.class))).thenAnswer(inv -> {
            StudentCourseBalance b = inv.getArgument(0);
            balances.put(key(b.getStudentId(), b.getSubjectId(), b.getTeachingMethodId()), b);
            return b;
        });
        doAnswer(inv -> balances.remove(key(inv.getArgument(0), inv.getArgument(1), inv.getArgument(2))))
            .when(balanceRepository).deleteByStudentIdAndSubjectIdAndTeachingMethodId(any(), any(), any());

        StudentClassBalanceLedgerRepository ledgerRepository = mock(StudentClassBalanceLedgerRepository.class);
        when(ledgerRepository.findBySourceTypeAndSourceId(any(), any())).thenAnswer(inv -> ledger.stream()
            .filter(e -> e.getSourceType() == inv.getArgument(0) && e.getSourceId().equals(inv.getArgument(1)))
            .toList());
        when(ledgerRepository.countBySourceTypeAndSourceId(any(), any())).thenAnswer(inv -> ledger.stream()
            .filter(e -> e.getSourceType() == inv.getArgument(0) && e.getSourceId().equals(inv.getArgument(1)))
            .count());
        when(ledgerRepository.sumDeltaHoursByStudentId(any())).thenAnswer(inv -> ledger.stream()
            .filter(e -> e.getStudentId().equals(inv.getArgument(0)))
            .map(StudentClassBalanceLedger::getDeltaHours)
            .reduce(BigDecimal.ZERO, BigDecimal::add));
        when(ledgerRepository.save(any(StudentClassBalanceLedger.class))).thenAnswer(inv -> {
            ledger.add(inv.getArgument(0));
            return inv.getArgument(0);
        });

        UuidRetryExecutor uuid = new UuidRetryExecutor();
        balanceService = new StudentCourseBalanceService(balanceRepository, billRepository, refunds,
            courseRepository, attendRepository, studentRepository, masterData, uuid);
        ledgerService = new StudentClassBalanceLedgerService(ledgerRepository, studentRepository, masterData, uuid);
    }

    /** 新增一張繳費單（狀態未繳費），只有一個品項。 */
    public Bill newBill(int numberOfClasses) {
        Bill bill = new Bill();
        bill.setId(UUID.randomUUID());
        bill.setStudent(student);
        bill.setStatus(Bill.BillStatus.未繳費);
        bill.setCreatedAt(LocalDateTime.now());
        BillItem item = new BillItem();
        item.setId(UUID.randomUUID());
        item.setSubject(subjectId);
        item.setTeachingMethod(methodId);
        item.setNumbersOfWeek(UUID.randomUUID());
        item.setNumberOfClasses(numberOfClasses);
        bill.replaceItems(new ArrayList<>(List.of(item)));
        bills.add(bill);
        return bill;
    }

    /** 模擬繳費單狀態變更前的快照（BillService.copyBillSnapshot 的效果：品項與學生相同）。 */
    public Bill snapshot(Bill bill) {
        Bill copy = new Bill();
        copy.setId(bill.getId());
        copy.setStudent(bill.getStudent());
        copy.setStatus(bill.getStatus());
        copy.replaceItems(new ArrayList<>(bill.getItems().stream().map(i -> {
            BillItem c = new BillItem();
            c.setId(i.getId());
            c.setSubject(i.getSubject());
            c.setTeachingMethod(i.getTeachingMethod());
            c.setNumberOfClasses(i.getNumberOfClasses());
            return c;
        }).toList()));
        return copy;
    }

    /** 已排一堂課（尚未點名）：時長 minutes 分鐘。 */
    public UUID reserve(int minutes) {
        UUID courseId = UUID.randomUUID();
        Course course = new Course();
        course.setId(courseId);
        course.setSubjectId(subjectId);
        course.setTeachingMethodId(methodId);
        course.setStartTime(LocalTime.of(8, 0));
        course.setEndTime(LocalTime.of(8, 0).plusMinutes(minutes));
        courses.put(courseId, course);
        CourseAttend attend = new CourseAttend();
        attend.setId(UUID.randomUUID());
        attend.setCourseId(courseId);
        attend.setRole(AttendanceType.Student);
        attend.setPersonId(studentId);
        attend.setRegisteredHours(BigDecimal.ZERO);
        attend.setIsRegistered(false);
        attends.add(attend);
        return courseId;
    }

    /** 已排的課點名 hours 小時（已消耗）。 */
    public void register(UUID courseId, String hours) {
        attends.stream().filter(a -> a.getCourseId().equals(courseId)).forEach(a -> {
            a.setRegisteredHours(new BigDecimal(hours));
            a.setIsRegistered(new BigDecimal(hours).signum() > 0);
        });
    }

    /** BR-06 入口：要求可排時數，不足時拋出例外。 */
    public void requireScheduling(int minutes, UUID excludedCourseId) {
        balanceService.requireSchedulingHours(studentId, subjectId, methodId,
            LocalTime.of(8, 0), LocalTime.of(8, 0).plusMinutes(minutes), excludedCourseId);
    }

    public BigDecimal purchasedHours() {
        return purchasedHours(subjectId);
    }

    /** 指定科目（同一授課方式）的已購時數；沒有額度紀錄視為 0。 */
    public BigDecimal purchasedHours(UUID subject) {
        StudentCourseBalance balance = balance(subject);
        return balance == null ? BigDecimal.ZERO : balance.getPurchasedHours();
    }

    /** 指定科目的額度紀錄（已購／已消耗／剩餘），沒有時回 null。 */
    public StudentCourseBalance balance(UUID subject) {
        return balances.get(key(studentId, subject, methodId));
    }

    public BigDecimal ledgerTotal() {
        return ledger.stream().filter(e -> e.getStudentId().equals(studentId))
            .map(StudentClassBalanceLedger::getDeltaHours).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static String key(Object student, Object subject, Object method) {
        return student + ":" + subject + ":" + method;
    }
}
