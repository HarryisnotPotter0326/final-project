package com.neo_morpheus.template_backend.app.Course;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Bill.BillRefundItemRepository;
import com.neo_morpheus.template_backend.app.Bill.BillRepository;
import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillItem;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.MasterData.Domain.MasterData;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

class CourseSchedulingQuotaTest {
    @Mock private StudentCourseBalanceRepository balances;
    @Mock private BillRepository bills;
    @Mock private BillRefundItemRepository refunds;
    @Mock private CourseRepository courses;
    @Mock private CourseAttendRepository attends;
    @Mock private StudentRepository students;
    @Mock private MasterDataRepository masterData;
    @Mock private UuidRetryExecutor uuidRetry;
    private StudentCourseBalanceService service;
    private final UUID studentId = UUID.randomUUID();
    private final UUID subjectId = UUID.randomUUID();
    private final UUID methodId = UUID.randomUUID();
    private final LocalTime start = LocalTime.of(17, 0);
    private final LocalTime end = LocalTime.of(18, 30);
    private List<CourseAttendMarker> reservations;

    @BeforeEach
    void setup() {
        MockitoAnnotations.openMocks(this);
        service = new StudentCourseBalanceService(balances, bills, refunds, courses, attends,
            students, masterData, uuidRetry);
        MasterData classHours = new MasterData();
        classHours.setValue("1.5");
        when(masterData.findByName("CLASS_HOURS")).thenReturn(Optional.of(classHours));
        when(refunds.sumRefundHoursByStudentAndCourseType(studentId, subjectId, methodId))
            .thenReturn(BigDecimal.ZERO);
        when(attends.findRegisteredStudentAttendsByStudentsAndCourseType(Set.of(studentId), subjectId, methodId))
            .thenReturn(List.of());
        reservations = new ArrayList<>();
        when(attends.findStudentReservations(studentId, subjectId, methodId))
            .thenAnswer(call -> reservations.stream().map(CourseAttendMarker::attend).toList());
    }

    @Test
    void unpaidStudentCannotReserve() {
        when(bills.findByStudentIdAndStatus(studentId, Bill.BillStatus.已繳費)).thenReturn(List.of());
        assertThatThrownBy(() -> require(null)).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("額度不足");
    }

    @Test
    void fourPaidClassesAllowFourReservationsButRejectFifth() {
        paidClasses(4);
        for (int i = 0; i < 4; i++) {
            assertThatCode(() -> require(null)).doesNotThrowAnyException();
            reserve();
        }
        assertThatThrownBy(() -> require(null)).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("額度不足");
    }

    @Test
    void updateExcludesItsOwnReservation() {
        paidClasses(1);
        UUID existing = reserve();
        assertThatCode(() -> require(existing)).doesNotThrowAnyException();
        assertThatThrownBy(() -> require(null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void registeredCourseCanBeEditedWithoutChargingItsOwnHoursTwice() {
        paidClasses(1);
        UUID existing = reserve();
        var attend = reservations.get(0).attend();
        attend.setRegisteredHours(new BigDecimal("1.50"));
        when(attends.findRegisteredStudentAttendsByStudentsAndCourseType(Set.of(studentId), subjectId, methodId))
            .thenReturn(List.of(attend));
        assertThatCode(() -> require(existing)).doesNotThrowAnyException();
    }

    @Test
    void partiallyRegisteredCourseStillReservesRemainingDuration() {
        paidClasses(1);
        reserve();
        var attend = reservations.get(0).attend();
        attend.setRegisteredHours(new BigDecimal("0.50"));
        when(attends.findRegisteredStudentAttendsByStudentsAndCourseType(Set.of(studentId), subjectId, methodId))
            .thenReturn(List.of(attend));
        assertThatThrownBy(() -> require(null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deletingReservationReleasesHours() {
        paidClasses(1);
        reserve();
        reservations.clear();
        assertThatCode(() -> require(null)).doesNotThrowAnyException();
    }

    private void require(UUID excluded) {
        service.requireSchedulingHours(studentId, subjectId, methodId, start, end, excluded);
    }

    private void paidClasses(int count) {
        Bill bill = new Bill();
        BillItem item = new BillItem();
        item.setId(UUID.randomUUID());
        item.setSubject(subjectId);
        item.setTeachingMethod(methodId);
        item.setNumberOfClasses(count);
        bill.setItems(List.of(item));
        when(bills.findByStudentIdAndStatus(studentId, Bill.BillStatus.已繳費)).thenReturn(List.of(bill));
    }

    private UUID reserve() {
        UUID id = UUID.randomUUID();
        com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend attend =
            new com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend();
        attend.setCourseId(id);
        com.neo_morpheus.template_backend.app.Course.Domain.Course course =
            new com.neo_morpheus.template_backend.app.Course.Domain.Course();
        course.setStartTime(start);
        course.setEndTime(end);
        when(courses.findById(id)).thenReturn(Optional.of(course));
        reservations.add(new CourseAttendMarker(attend));
        return id;
    }

    private record CourseAttendMarker(com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend attend) {}
}
