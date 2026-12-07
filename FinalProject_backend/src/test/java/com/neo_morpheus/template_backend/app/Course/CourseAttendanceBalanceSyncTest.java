package com.neo_morpheus.template_backend.app.Course;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendanceBatchUpdateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendanceUpdateItemModal;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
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

/**
 * T-01／T-08 補強：UC-04 點名與 BR-05／BR-06 的同步。
 *
 * <ul>
 *   <li>BR-05：點名時，學生的額度與流水帳要同步（「同步」這個呼叫本身就是需求，因此驗證呼叫）。</li>
 *   <li>BR-06：已消耗＝學生的點名時數；老師的點名時數不扣學生額度。</li>
 *   <li>BR-06：刪除已點名的課程會把學生已消耗的時數還回去。</li>
 * </ul>
 */
class CourseAttendanceBalanceSyncTest {
    @Mock CourseRepository courses;
    @Mock CourseAttendRepository attends;
    @Mock TeacherRepository teachers;
    @Mock StudentRepository students;
    @Mock StudentCourseBalanceService balances;
    @Mock StudentClassBalanceLedgerService ledger;
    @InjectMocks CourseService service;

    private final UUID courseId = UUID.randomUUID();
    private final UUID subjectId = UUID.randomUUID();
    private final UUID methodId = UUID.randomUUID();
    private final UUID teacherId = UUID.randomUUID();
    private final UUID studentA = UUID.randomUUID();
    private final UUID studentB = UUID.randomUUID();
    private CourseAttend teacherAttend;
    private CourseAttend attendA;
    private CourseAttend attendB;
    private Course course;

    @BeforeEach
    void setup() {
        MockitoAnnotations.openMocks(this);
        DeptScopeContext.setDeptIds(Set.of(UUID.randomUUID()));
        course = new Course();
        course.setId(courseId);
        course.setSubjectId(subjectId);
        course.setTeachingMethodId(methodId);
        course.setStartTime(LocalTime.of(17, 0));
        course.setEndTime(LocalTime.of(18, 30));
        when(courses.findByIdAndDeptIdIn(eq(courseId), any())).thenReturn(Optional.of(course));
        when(courses.findById(courseId)).thenReturn(Optional.of(course));
        teacherAttend = attend(AttendanceType.Teacher, teacherId);
        attendA = attend(AttendanceType.Student, studentA);
        attendB = attend(AttendanceType.Student, studentB);
        when(attends.findByCourseId(courseId)).thenReturn(List.of(teacherAttend, attendA, attendB));
        when(attends.saveAll(any())).thenAnswer(inv -> inv.getArgument(0));
        when(teachers.findAllById(any())).thenReturn(List.of());
        when(students.findAllById(any())).thenReturn(List.of());
    }

    @AfterEach
    void cleanup() {
        DeptScopeContext.clear();
    }

    @Test
    void UC04_batch_attendance_for_teacher_and_two_students_is_saved_with_status() {
        service.updateAttendance(new CourseAttendanceBatchUpdateModal(courseId, List.of(
            item(AttendanceType.Teacher, teacherId, AttendanceStatus.出席, "1.5"),
            item(AttendanceType.Student, studentA, AttendanceStatus.出席, "1.5"),
            item(AttendanceType.Student, studentB, AttendanceStatus.曠課, "0"))));

        assertThat(attendA.getAttendStatus()).isEqualTo(AttendanceStatus.出席);
        assertThat(attendB.getAttendStatus()).isEqualTo(AttendanceStatus.曠課);
        // BR-06：學生點名時數即已消耗
        assertThat(attendA.getRegisteredHours()).isEqualByComparingTo("1.5");
        assertThat(attendA.getIsRegistered()).isTrue();
        assertThat(attendB.getRegisteredHours()).isEqualByComparingTo("0");
        assertThat(attendB.getIsRegistered()).isFalse();
    }

    @Test
    void BR06_teacher_attendance_hours_never_count_as_student_consumption() {
        teacherAttend.setRegisteredHours(new BigDecimal("9.99"));
        teacherAttend.setIsRegistered(true);

        service.updateAttendance(new CourseAttendanceBatchUpdateModal(courseId, List.of(
            item(AttendanceType.Teacher, teacherId, AttendanceStatus.出席, "1.5"))));

        assertThat(teacherAttend.getAttendHours()).isEqualByComparingTo("1.5");
        assertThat(teacherAttend.getRegisteredHours()).isEqualByComparingTo("0");
        assertThat(teacherAttend.getIsRegistered()).isFalse();
        verify(balances, never()).syncForCourseAttend(eq(teacherId), any(), any());
        verify(ledger, never()).syncCourseAttendBalance(any(), eq(teacherId), anyInt());
    }

    @Test
    void BR05_each_student_balance_is_synchronized_once_per_attendance_and_teacher_is_not() {
        service.updateAttendance(new CourseAttendanceBatchUpdateModal(courseId, List.of(
            item(AttendanceType.Teacher, teacherId, AttendanceStatus.出席, "1.5"),
            item(AttendanceType.Student, studentA, AttendanceStatus.出席, "1.5"),
            item(AttendanceType.Student, studentB, AttendanceStatus.出席, "1"))));

        verify(balances, times(1)).syncForCourseAttend(studentA, subjectId, methodId);
        verify(balances, times(1)).syncForCourseAttend(studentB, subjectId, methodId);
        verify(balances, never()).syncForCourseAttend(eq(teacherId), any(), any());
        verify(ledger, times(1)).syncCourseAttendBalance(eq(attendA), eq(studentA), anyInt());
        verify(ledger, times(1)).syncCourseAttendBalance(eq(attendB), eq(studentB), anyInt());
    }

    @Test
    void BR06_deleting_registered_course_returns_consumed_hours_of_students_only() {
        attendA.setRegisteredHours(new BigDecimal("1.5"));
        attendA.setIsRegistered(true);
        teacherAttend.setRegisteredHours(new BigDecimal("1.5"));
        // studentB 沒有點名時數：不需要回補

        service.delete(courseId);

        verify(ledger).reverseCourseAttendBalance(eq(attendA), eq(studentA), anyInt());
        verify(balances).syncForCourseAttend(studentA, subjectId, methodId);
        verify(ledger, never()).reverseCourseAttendBalance(eq(teacherAttend), any(), anyInt());
        verify(ledger, never()).reverseCourseAttendBalance(eq(attendB), any(), anyInt());
        verify(attends).deleteByCourseId(courseId);
        verify(courses).delete(course);
    }

    private CourseAttend attend(AttendanceType role, UUID personId) {
        CourseAttend attend = new CourseAttend();
        attend.setId(UUID.randomUUID());
        attend.setCourseId(courseId);
        attend.setRole(role);
        attend.setPersonId(personId);
        attend.setAttendHours(BigDecimal.ZERO);
        attend.setRegisteredHours(BigDecimal.ZERO);
        attend.setIsRegistered(false);
        return attend;
    }

    private CourseAttendanceUpdateItemModal item(AttendanceType type, UUID personId, AttendanceStatus status, String hours) {
        return new CourseAttendanceUpdateItemModal(type, personId, status, new BigDecimal(hours));
    }
}
