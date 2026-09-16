package com.neo_morpheus.template_backend.app.Student;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Dept.DeptRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentCreateModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Mapper.StudentMapper;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionService;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeService;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

class StudentServiceTest {

    @Mock private StudentRepository studentRepository;
    @Mock private StudentMapper studentMapper;
    @Mock private DeptRepository deptRepository;
    @Mock private StudentCourseBalanceService studentCourseBalanceService;
    @Mock private SubjectService subjectService;
    @Mock private TeachingMethodService teachingMethodService;
    @Mock private TuitionFeeVersionRepository tuitionFeeVersionRepository;
    @Mock private TuitionFeeVersionService tuitionFeeVersionService;
    @Mock private DeptScopeService deptScopeService;

    private StudentService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service = new StudentService(
            studentRepository,
            studentMapper,
            deptRepository,
            studentCourseBalanceService,
            subjectService,
            teachingMethodService,
            tuitionFeeVersionRepository,
            tuitionFeeVersionService,
            new UuidRetryExecutor(),
            deptScopeService
        );
    }

    @AfterEach
    void tearDown() {
        DeptScopeContext.clear();
    }

    @Test
    void create_withoutDeptId_usesCurrentAccountsAssignedDept() {
        UUID assignedDeptId = UUID.randomUUID();
        UUID tuitionFeeVersionId = UUID.randomUUID();
        Student student = new Student();

        DeptScopeContext.setDeptIds(Set.of(assignedDeptId));
        when(deptScopeService.resolveAssignedDeptIdsForCurrentUserRole()).thenReturn(List.of(assignedDeptId));
        when(deptRepository.existsById(assignedDeptId)).thenReturn(true);
        when(studentMapper.toEntity(any(StudentCreateModal.class))).thenReturn(student);
        when(tuitionFeeVersionService.resolveVersionForNewStudent()).thenReturn(tuitionFeeVersionId);
        when(studentRepository.save(any(Student.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.create(requestWithoutDeptId());

        ArgumentCaptor<Student> captor = ArgumentCaptor.forClass(Student.class);
        verify(studentRepository).save(captor.capture());
        assertThat(captor.getValue().getDeptId()).isEqualTo(assignedDeptId);
        assertThat(captor.getValue().getTuitionFeeVersionId()).isEqualTo(tuitionFeeVersionId);
    }

    @Test
    void create_withoutDeptId_rejectsAmbiguousMultipleAssignedDepts() {
        UUID firstDeptId = UUID.randomUUID();
        UUID secondDeptId = UUID.randomUUID();

        DeptScopeContext.setDeptIds(Set.of(firstDeptId, secondDeptId));
        when(deptScopeService.resolveAssignedDeptIdsForCurrentUserRole())
            .thenReturn(List.of(firstDeptId, secondDeptId));
        when(studentMapper.toEntity(any(StudentCreateModal.class))).thenReturn(new Student());

        assertThatThrownBy(() -> service.create(requestWithoutDeptId()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("請指定 deptId");

        verify(studentRepository, never()).save(any(Student.class));
    }

    private StudentCreateModal requestWithoutDeptId() {
        return new StudentCreateModal(
            "測試學生",
            LocalDate.of(2015, 1, 1),
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null
        );
    }
}
