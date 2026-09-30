package com.neo_morpheus.template_backend.app.Course;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.times;

import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseCreateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseSplitModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend;
import com.neo_morpheus.template_backend.app.Course.Domain.Mapper.CourseMapper;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.CurriculumMember;
import com.neo_morpheus.template_backend.app.Grade.GradeRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.Template.TemplateRepository;
import com.neo_morpheus.template_backend.app.TutorDuty.TutorDutyRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.common.AttendanceType;
import java.time.LocalDate;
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

class CourseServiceQuotaEntryPointTest {
    @Mock CourseRepository courses;
    @Mock CourseAttendRepository attends;
    @Mock CourseMapper mapper;
    @Mock TemplateRepository templates;
    @Mock TutorDutyRepository tutorDuties;
    @Mock SubjectService subjects;
    @Mock TeachingMethodService methods;
    @Mock TeacherRepository teachers;
    @Mock StudentRepository students;
    @Mock GradeRepository grades;
    @Mock StudentCourseBalanceService balances;
    @Mock StudentClassBalanceLedgerService ledger;
    @Mock UuidRetryExecutor uuidRetry;
    @InjectMocks CourseService service;
    private final UUID studentId = UUID.randomUUID();
    private final UUID deptId = UUID.randomUUID();
    private final UUID subjectId = UUID.randomUUID();
    private final UUID methodId = UUID.randomUUID();
    private final UUID teacherId = UUID.randomUUID();
    private final LocalTime start = LocalTime.of(17, 0);
    private final LocalTime end = LocalTime.of(18, 30);

    @BeforeEach
    void setup() {
        MockitoAnnotations.openMocks(this);
        DeptScopeContext.setDeptIds(Set.of(deptId));
        Student student = new Student();
        student.setId(studentId);
        student.setDeptId(deptId);
        when(students.findAllById(List.of(studentId))).thenReturn(List.of(student));
        when(students.lockById(studentId)).thenReturn(Optional.of(student));
        Teacher teacher = new Teacher();
        teacher.setId(teacherId);
        when(teachers.findById(teacherId)).thenReturn(Optional.of(teacher));
    }

    @AfterEach void cleanup() { DeptScopeContext.clear(); }

    @Test
    void directCreateRejectsUnpaidStudentBeforeSavingCourse() {
        org.mockito.Mockito.doThrow(new IllegalArgumentException("已付款課程額度不足"))
            .when(balances).requireSchedulingHours(eq(studentId), eq(subjectId), eq(methodId), eq(start), eq(end), eq(null));
        var request = new CourseCreateModal("正式", null, null, subjectId, methodId,
            LocalDate.of(2026, 10, 1), start, end, null, teacherId, List.of(studentId));
        assertThatThrownBy(() -> service.create(request)).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("額度不足");
        verify(courses, never()).save(any());
    }

    @Test
    void generatedCourseRejectsExhaustedQuotaBeforeSavingCourse() {
        UUID templateId = UUID.randomUUID();
        Curriculum curriculum = new Curriculum();
        curriculum.setId(UUID.randomUUID());
        curriculum.setTemplateId(templateId);
        curriculum.setSubjectId(subjectId);
        curriculum.setTeachingMethodId(methodId);
        curriculum.setStartTime(start);
        curriculum.setEndTime(end);
        Template template = new Template();
        template.setId(templateId);
        template.setDeptId(deptId);
        when(templates.findById(templateId)).thenReturn(Optional.of(template));
        CurriculumMember teacher = new CurriculumMember();
        teacher.setRole("Teacher");
        teacher.setPersonId(teacherId);
        CurriculumMember student = new CurriculumMember();
        student.setRole("Student");
        student.setPersonId(studentId);
        org.mockito.Mockito.doThrow(new IllegalArgumentException("已付款課程額度不足"))
            .when(balances).requireSchedulingHours(eq(studentId), eq(subjectId), eq(methodId), eq(start), eq(end), eq(null));
        assertThatThrownBy(() -> service.createGeneratedCourseFromCurriculum(curriculum,
            List.of(teacher, student), LocalDate.of(2026, 10, 1)))
            .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("額度不足");
        verify(courses, never()).save(any());
    }

    @Test
    void splitRecreatesExactlyTheOriginalDuration() {
        UUID courseId = UUID.randomUUID();
        Course original = new Course();
        original.setId(courseId);
        original.setSubjectId(subjectId);
        original.setTeachingMethodId(methodId);
        original.setStartTime(start);
        original.setEndTime(end);
        original.setType("正式");
        when(courses.findByIdAndDeptIdIn(eq(courseId), any())).thenReturn(Optional.of(original));
        CourseAttend teacher = new CourseAttend();
        teacher.setRole(AttendanceType.Teacher);
        teacher.setPersonId(teacherId);
        CourseAttend student = new CourseAttend();
        student.setRole(AttendanceType.Student);
        student.setPersonId(studentId);
        when(attends.findByCourseId(courseId)).thenReturn(List.of(teacher, student));
        CourseService spy = org.mockito.Mockito.spy(service);
        org.mockito.Mockito.doReturn(null).when(spy).create(any(CourseCreateModal.class));
        var split = new CourseSplitModal(List.of(
            new CourseSplitModal.SubCourseModal(LocalDate.of(2026, 10, 1), start, LocalTime.of(17, 45)),
            new CourseSplitModal.SubCourseModal(LocalDate.of(2026, 10, 1), LocalTime.of(17, 45), end)));
        spy.split(courseId, split);
        verify(spy, times(2)).create(any(CourseCreateModal.class));
        verify(attends).flush();
        verify(courses).flush();
    }
}
