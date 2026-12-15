package com.neo_morpheus.template_backend.app.Course;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendanceBatchUpdateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendanceUpdateItemModal;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.AttendanceStatus;
import com.neo_morpheus.template_backend.common.AttendanceType;
import java.math.BigDecimal;
import java.time.LocalTime;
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

class CourseAttendanceDurationTest {
    @Mock CourseRepository courses;
    @Mock CourseAttendRepository attends;
    @Mock TeacherRepository teachers;
    @Mock StudentRepository students;
    @Mock StudentCourseBalanceService balances;
    @Mock StudentClassBalanceLedgerService ledger;
    @InjectMocks CourseService service;
    private final UUID courseId = UUID.randomUUID();
    private final UUID studentId = UUID.randomUUID();
    private CourseAttend attendance;

    @BeforeEach
    void setup() {
        MockitoAnnotations.openMocks(this);
        DeptScopeContext.setDeptIds(Set.of(UUID.randomUUID()));
        Course course = new Course();
        course.setId(courseId);
        course.setSubjectId(UUID.randomUUID());
        course.setTeachingMethodId(UUID.randomUUID());
        course.setStartTime(LocalTime.of(10, 0));
        course.setEndTime(LocalTime.of(11, 0));
        when(courses.findByIdAndDeptIdIn(eq(courseId), any())).thenReturn(Optional.of(course));
        attendance = new CourseAttend();
        attendance.setRole(AttendanceType.Student);
        attendance.setPersonId(studentId);
        attendance.setAttendHours(BigDecimal.ZERO);
        when(attends.findByCourseId(courseId)).thenReturn(List.of(attendance));
    }

    @AfterEach void cleanup() { DeptScopeContext.clear(); }

    @Test
    void rejectsTwoHoursForOneHourCourseBeforeAttendanceOrBalanceWrites() {
        var request = request("2");
        assertThatThrownBy(() -> service.updateAttendance(request))
            .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("不可超過課程長度");
        org.assertj.core.api.Assertions.assertThat(attendance.getAttendHours()).isEqualByComparingTo("0");
        verify(attends, never()).saveAll(any());
    }

    @Test
    void acceptsZeroAndFullCourseDurationThroughPublicUpdate() {
        attendance.setRole(AttendanceType.Teacher);
        when(attends.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(teachers.findAllById(any())).thenReturn(List.of());
        for (String hours : List.of("0", "1")) {
            var result = service.updateAttendance(request(AttendanceType.Teacher, hours));
            assertThat(result).hasSize(1);
            assertThat(result.get(0).attendHours()).isEqualByComparingTo(hours);
            assertThat(attendance.getAttendHours()).isEqualByComparingTo(hours);
        }
        verify(attends, times(2)).saveAll(any());
    }

    @Test
    void validStudentAttendanceSynchronizesRegistrationAndBalance() {
        attendance.setId(UUID.randomUUID());
        when(attends.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(students.findAllById(any())).thenReturn(List.of());
        for (String hours : List.of("0", "1")) {
            var result = service.updateAttendance(request(hours));
            assertThat(result.get(0).registeredHours()).isEqualByComparingTo(hours);
            assertThat(result.get(0).isRegistered()).isEqualTo(!hours.equals("0"));
        }
        verify(ledger, times(2)).syncCourseAttendBalance(eq(attendance), eq(studentId), any(Integer.class));
        verify(balances, times(2)).syncForCourseAttend(eq(studentId), any(), any());
    }

    @Test
    void validThenInvalidBatchHasNoAttendanceOrBalanceWrites() {
        UUID anotherStudent = UUID.randomUUID();
        CourseAttend second = new CourseAttend();
        second.setRole(AttendanceType.Student);
        second.setPersonId(anotherStudent);
        when(attends.findByCourseId(courseId)).thenReturn(List.of(attendance, second));
        var request = new CourseAttendanceBatchUpdateModal(courseId, List.of(
            new CourseAttendanceUpdateItemModal(AttendanceType.Student, studentId, AttendanceStatus.出席, BigDecimal.ONE),
            new CourseAttendanceUpdateItemModal(AttendanceType.Student, anotherStudent, AttendanceStatus.出席, BigDecimal.valueOf(2))));
        assertThatThrownBy(() -> service.updateAttendance(request)).isInstanceOf(IllegalArgumentException.class);
        assertThat(attendance.getAttendHours()).isEqualByComparingTo("0");
        verify(attends, never()).saveAll(any());
        verify(ledger, never()).syncCourseAttendBalance(any(), any(), any(Integer.class));
        verify(balances, never()).syncForCourseAttend(any(), any(), any());
    }

    @Test
    void secondsInCourseDurationAllowFractionalHour() {
        Course course = new Course();
        course.setId(courseId);
        course.setStartTime(LocalTime.of(10, 0));
        course.setEndTime(LocalTime.of(11, 0, 36));
        when(courses.findByIdAndDeptIdIn(eq(courseId), any())).thenReturn(Optional.of(course));
        attendance.setRole(AttendanceType.Teacher);
        when(attends.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(teachers.findAllById(any())).thenReturn(List.of());
        assertThat(service.updateAttendance(request(AttendanceType.Teacher, "1.01"))
            .get(0).attendHours()).isEqualByComparingTo("1.01");
    }

    private CourseAttendanceBatchUpdateModal request(String hours) {
        return request(AttendanceType.Student, hours);
    }

    private CourseAttendanceBatchUpdateModal request(AttendanceType type, String hours) {
        return new CourseAttendanceBatchUpdateModal(courseId, List.of(
            new CourseAttendanceUpdateItemModal(type, studentId,
                AttendanceStatus.出席, new BigDecimal(hours))));
    }
}
