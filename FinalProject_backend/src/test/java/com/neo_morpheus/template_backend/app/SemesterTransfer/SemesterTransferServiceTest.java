package com.neo_morpheus.template_backend.app.SemesterTransfer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeViewModal;
import com.neo_morpheus.template_backend.app.Grade.GradeService;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferDashboardViewModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.AuditorContext;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class SemesterTransferServiceTest {

    @Mock
    private GradeService gradeService;

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private MasterDataRepository masterDataRepository;

    @Mock
    private SemesterTransferHistoryRepository historyRepository;

    @Mock
    private DeptClosureRepository deptClosureRepository;

    @Mock
    private UuidRetryExecutor uuidRetryExecutor;

    @Mock
    private AuditorContext auditorContext;

    private SemesterTransferService service;

    @BeforeEach
    void setUp() {
        service = new SemesterTransferService(
            gradeService,
            studentRepository,
            masterDataRepository,
            historyRepository,
            deptClosureRepository,
            uuidRetryExecutor,
            auditorContext
        );
    }

    @AfterEach
    void tearDown() {
        DeptScopeContext.clear();
    }

    @Test
    void getDashboard_rejectsBranchScope() {
        UUID branchId = UUID.randomUUID();
        DeptScopeContext.setDeptIds(Set.of(branchId));
        when(deptClosureRepository.findLevelByDeptId(branchId)).thenReturn(2);

        SecurityException exception = assertThrows(SecurityException.class, service::getDashboard);

        assertEquals("學年轉換僅限總部操作。", exception.getMessage());
    }

    @Test
    void getDashboard_returnsGradePreviewForHeadquarters() {
        UUID headquartersId = UUID.randomUUID();
        UUID gradeOneId = UUID.randomUUID();
        UUID gradeTwoId = UUID.randomUUID();
        UUID terminalGradeId = UUID.randomUUID();
        DeptScopeContext.setDeptIds(Set.of(headquartersId));
        when(deptClosureRepository.findLevelByDeptId(headquartersId)).thenReturn(1);
        when(masterDataRepository.findByName(any())).thenReturn(Optional.empty());
        when(gradeService.listOrdered()).thenReturn(List.of(
            new GradeViewModal(gradeOneId, "國一", null, 7),
            new GradeViewModal(gradeTwoId, "國二", null, 8),
            new GradeViewModal(terminalGradeId, "國三", null, 9)
        ));
        Student studentOne = new Student();
        studentOne.setGradeId(gradeOneId);
        Student studentTwo = new Student();
        studentTwo.setGradeId(gradeOneId);
        when(studentRepository.findByGradeIdIn(any())).thenReturn(List.of(studentOne, studentTwo));
        when(historyRepository.findAllByOrderByTransferYearDesc()).thenReturn(List.of());
        when(historyRepository.existsByTransferYear(any())).thenReturn(false);

        SemesterTransferDashboardViewModal result = service.getDashboard();

        assertEquals(2, result.affectedStudentCount());
        assertEquals(3, result.gradeTransferRules().size());
        assertEquals("國二", result.gradeTransferRules().get(0).nextGradeName());
        assertNull(result.gradeTransferRules().get(2).nextGradeName());
    }
}
