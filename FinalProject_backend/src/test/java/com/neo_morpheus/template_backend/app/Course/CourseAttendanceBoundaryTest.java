package com.neo_morpheus.template_backend.app.Course;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

/**
 * T-01 邊界值：BR-07 點名時數必須介於 0 和課程時長之間（以秒計時，可以是小數小時）。
 *
 * <p>四個必測值：0、等於課程時長、超過 1 秒、負值。「超過 1 秒」用 59 分 59 秒的課程搭配 1.00 小時表示
 * （3600 秒 − 3599 秒 = 1 秒），避免小數小時無法精確表示 1 秒。
 */
class CourseAttendanceBoundaryTest {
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
        attendance = new CourseAttend();
        attendance.setId(UUID.randomUUID());
        attendance.setRole(AttendanceType.Student);
        attendance.setPersonId(studentId);
        attendance.setAttendHours(BigDecimal.ZERO);
        when(attends.findByCourseId(courseId)).thenReturn(List.of(attendance));
        lenient().when(attends.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
        lenient().when(students.findAllById(any())).thenReturn(List.of());
    }

    @AfterEach
    void cleanup() {
        DeptScopeContext.clear();
    }

    @ParameterizedTest(name = "BR07 課程 {0}～{1}，點名 {2} 小時 → {3}")
    @CsvSource({
        // 下界：0 小時有效
        "10:00:00, 11:00:00, 0,     有效",
        // 上界：等於課程時長 1 小時（3600 秒）有效
        "10:00:00, 11:00:00, 1,     有效",
        // 上界 + 1 秒：課程 3599 秒，點名 1.00 小時 = 3600 秒 → 無效
        "10:00:00, 10:59:59, 1.00,  無效",
        // 下界 − 一個最小單位：負值無效
        "10:00:00, 11:00:00, -0.01, 無效",
    })
    void BR07_attend_hours_boundary(String start, String end, String hours, String expected) {
        course(start, end);

        if (expected.equals("有效")) {
            var result = service.updateAttendance(request(hours));
            assertThat(result.get(0).attendHours()).isEqualByComparingTo(hours);
            assertThat(attendance.getRegisteredHours()).isEqualByComparingTo(hours);
            // 有時數才算登記
            assertThat(attendance.getIsRegistered()).isEqualTo(new BigDecimal(hours).signum() > 0);
        } else {
            assertThatThrownBy(() -> service.updateAttendance(request(hours)))
                .isInstanceOf(IllegalArgumentException.class);
            // 無效時不得寫入
            assertThat(attendance.getAttendHours()).isEqualByComparingTo("0");
        }
    }

    @Test
    void BR07_fractional_hour_from_seconds_within_duration_is_accepted() {
        // 課程 10:00:00～10:30:36 = 1836 秒 = 0.51 小時；點名 0.51 小時 = 1836 秒 → 剛好等於時長，有效
        course("10:00:00", "10:30:36");

        var result = service.updateAttendance(request("0.51"));

        assertThat(result.get(0).attendHours()).isEqualByComparingTo("0.51");
    }

    @Test
    void BR07_DEF01_three_decimal_hours_within_duration_is_accepted() {
        // BR-07：0 ≤ 時數 ≤ 課程時長即有效；0.333 小時 = 1198.8 秒 < 3600 秒
        // DEF-01 修正前 setScale(2) 未指定進位方式而拋出 ArithmeticException；修正後四捨五入至 2 位
        course("10:00:00", "11:00:00");

        var result = service.updateAttendance(request("0.333"));

        assertThat(result).hasSize(1);
        assertThat(result.get(0).attendHours()).isEqualByComparingTo("0.33");
    }

    private void course(String start, String end) {
        Course course = new Course();
        course.setId(courseId);
        course.setSubjectId(UUID.randomUUID());
        course.setTeachingMethodId(UUID.randomUUID());
        course.setStartTime(LocalTime.parse(start));
        course.setEndTime(LocalTime.parse(end));
        when(courses.findByIdAndDeptIdIn(eq(courseId), any())).thenReturn(Optional.of(course));
    }

    private CourseAttendanceBatchUpdateModal request(String hours) {
        return new CourseAttendanceBatchUpdateModal(courseId, List.of(
            new CourseAttendanceUpdateItemModal(AttendanceType.Student, studentId, AttendanceStatus.出席,
                new BigDecimal(hours))));
    }
}
