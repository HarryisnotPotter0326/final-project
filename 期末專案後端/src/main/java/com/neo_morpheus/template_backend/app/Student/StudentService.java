package com.neo_morpheus.template_backend.app.Student;

import com.neo_morpheus.template_backend.app.Dept.DeptRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentCreateModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentUpdateModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentViewModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Mapper.StudentMapper;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionService;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeService;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class StudentService {

    private final StudentRepository studentRepository;
    private final StudentMapper studentMapper;
    private final DeptRepository deptRepository;
    private final StudentCourseBalanceService studentCourseBalanceService;
    private final SubjectService subjectService;
    private final TeachingMethodService teachingMethodService;
    private final TuitionFeeVersionRepository tuitionFeeVersionRepository;
    private final TuitionFeeVersionService tuitionFeeVersionService;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final DeptScopeService deptScopeService;

    public StudentService(
        StudentRepository studentRepository,
        StudentMapper studentMapper,
        DeptRepository deptRepository,
        StudentCourseBalanceService studentCourseBalanceService,
        SubjectService subjectService,
        TeachingMethodService teachingMethodService,
        TuitionFeeVersionRepository tuitionFeeVersionRepository,
        TuitionFeeVersionService tuitionFeeVersionService,
        UuidRetryExecutor uuidRetryExecutor,
        DeptScopeService deptScopeService
    ) {
        this.studentRepository = studentRepository;
        this.studentMapper = studentMapper;
        this.deptRepository = deptRepository;
        this.studentCourseBalanceService = studentCourseBalanceService;
        this.subjectService = subjectService;
        this.teachingMethodService = teachingMethodService;
        this.tuitionFeeVersionRepository = tuitionFeeVersionRepository;
        this.tuitionFeeVersionService = tuitionFeeVersionService;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.deptScopeService = deptScopeService;
    }

    @Transactional
    public StudentViewModal create(StudentCreateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            return uuidRetryExecutor.executeWithUuid(id -> {
                Student student = studentMapper.toEntity(request);
                student.setId(id);
                student.setDeptId(resolveDeptIdOrDefault(request.deptId(), manageableDeptIds));
                if (student.getContinuing() == null) {
                    student.setContinuing(true);
                }
                if (student.getTuitionFeeVersionId() == null) {
                    student.setTuitionFeeVersionId(tuitionFeeVersionService.resolveVersionForNewStudent());
                } else {
                    ensureTuitionFeeVersionExists(student.getTuitionFeeVersionId());
                }
                Student saved = studentRepository.save(student);
                return studentMapper.toViewModal(saved);
            });
        } catch (EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("學生建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("學生建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("學生建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public StudentViewModal get(UUID id) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        return studentMapper.toViewModal(findOrThrowInScope(id, manageableDeptIds));
    }

    @Transactional
    public Page<StudentViewModal> list(
        String name,
        UUID gradeId,
        UUID schoolId,
        UUID deptId,
        BigDecimal remainingClassesLt,
        BigDecimal remainingClassesPercentLt,
        Pageable pageable
    ) {
        validateFilters(remainingClassesLt, remainingClassesPercentLt);
        Set<UUID> manageableDeptIds = requireManageableDeptIds();

        Set<UUID> effectiveDeptIds;
        if (deptId == null) {
            effectiveDeptIds = manageableDeptIds;
        } else if (manageableDeptIds.contains(deptId)) {
            effectiveDeptIds = Set.of(deptId);
        } else {
            throw new SecurityException("無權限查詢此分部資料。deptId=" + deptId);
        }

        Specification<Student> spec = Specification.where(SpecUtils.<Student>like("name", name))
            .and(SpecUtils.equal("gradeId", gradeId))
            .and(SpecUtils.equal("schoolId", schoolId))
            .and(SpecUtils.in("deptId", effectiveDeptIds))
            .and(SpecUtils.decimalLessThan("remainingClasses", remainingClassesLt))
            .and(SpecUtils.decimalLessThan("remainingClasses", remainingClassesPercentLt));

        return studentRepository.findAll(spec, pageable)
            .map(studentMapper::toViewModal);
    }

    @Transactional
    public List<SelectionView> listSelections() {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        return studentRepository.findSelectionsByDeptIds(manageableDeptIds);
    }

    @Transactional
    public List<SelectionView> listCourseSelections(UUID subjectId, UUID teachingMethodId) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        subjectService.get(subjectId);
        teachingMethodService.get(teachingMethodId);
        return studentCourseBalanceService.listAvailableStudentSelections(
            manageableDeptIds,
            subjectId,
            teachingMethodId
        );
    }

    @Transactional
    public StudentViewModal update(UUID id, StudentUpdateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            Student student = findOrThrowInScope(id, manageableDeptIds);
            if (request.deptId() != null) {
                ensureDeptExistsAndInScope(request.deptId(), manageableDeptIds);
            }
            if (request.tuitionFeeVersionId() != null) {
                ensureTuitionFeeVersionExists(request.tuitionFeeVersionId());
            }
            studentMapper.updateEntity(request, student);
            if (student.getDeptId() == null) {
                student.setDeptId(resolveDeptIdOrDefault(null, manageableDeptIds));
            }
            if (student.getContinuing() == null) {
                student.setContinuing(true);
            }
            Student saved = studentRepository.save(student);
            return studentMapper.toViewModal(saved);
        } catch (EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("學生更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("學生更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("學生更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        Student student = findOrThrowInScope(id, manageableDeptIds);
        studentRepository.delete(student);
    }

    private Student findOrThrowInScope(UUID id, Set<UUID> manageableDeptIds) {
        return studentRepository.findByIdAndDeptIdIn(id, manageableDeptIds)
            .orElseThrow(() -> new SecurityException("無權限存取此學生資料。id=" + id));
    }

    private UUID resolveDeptIdOrDefault(UUID deptId, Set<UUID> manageableDeptIds) {
        UUID resolved = deptId == null ? resolveCurrentAccountDeptId() : deptId;
        ensureDeptExistsAndInScope(resolved, manageableDeptIds);
        return resolved;
    }

    private UUID resolveCurrentAccountDeptId() {
        List<UUID> assignedDeptIds = deptScopeService.resolveAssignedDeptIdsForCurrentUserRole();
        if (assignedDeptIds.isEmpty()) {
            throw new SecurityException("目前帳號與角色沒有設定所屬分部。");
        }
        if (assignedDeptIds.size() > 1) {
            throw new IllegalArgumentException("目前帳號與角色屬於多個分部，請指定 deptId。");
        }
        return assignedDeptIds.get(0);
    }

    private void ensureDeptExistsAndInScope(UUID deptId, Set<UUID> manageableDeptIds) {
        if (!deptRepository.existsById(deptId)) {
            throw new EntityNotFoundException("找不到分部，id=" + deptId);
        }
        if (!manageableDeptIds.contains(deptId)) {
            throw new SecurityException("無權限操作此分部資料。deptId=" + deptId);
        }
    }

    private void ensureTuitionFeeVersionExists(UUID versionId) {
        if (!tuitionFeeVersionRepository.existsById(versionId)) {
            throw new EntityNotFoundException("找不到學費版本，id=" + versionId);
        }
    }

    private Set<UUID> requireManageableDeptIds() {
        Set<UUID> manageableDeptIds = DeptScopeContext.getDeptIds();
        if (manageableDeptIds.isEmpty()) {
            throw new SecurityException("目前角色沒有可管理的分佈。");
        }
        return manageableDeptIds;
    }

    private void validateFilters(BigDecimal remainingClassesLt, BigDecimal remainingClassesPercentLt) {
        if (remainingClassesLt != null && remainingClassesLt.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("remainingClassesLt 不可小於 0");
        }
        if (remainingClassesPercentLt != null && remainingClassesPercentLt.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("remainingClassesPercentLt 不可小於 0");
        }
        if (remainingClassesPercentLt != null && remainingClassesPercentLt.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("remainingClassesPercentLt 不可大於 100");
        }
    }

}
