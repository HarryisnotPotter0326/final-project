package com.neo_morpheus.template_backend.app.Curriculum;

import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.CurriculumMember;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto.CurriculumCreateModal;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto.CurriculumUpdateModal;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto.CurriculumViewModal;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Mapper.CurriculumMapper;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.NumbersOfWeekService;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService.AlertMessageView;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.Template.TemplateRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.IdNameView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class CurriculumService {

    private final CurriculumRepository curriculumRepository;
    private final CurriculumMemberRepository curriculumMemberRepository;
    private final CurriculumMapper curriculumMapper;
    private final StudentCourseBalanceService studentCourseBalanceService;
    private final NumbersOfWeekService numbersOfWeekService;
    private final TemplateRepository templateRepository;
    private final SubjectService subjectService;
    private final TeachingMethodService teachingMethodService;
    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final UuidRetryExecutor uuidRetryExecutor;

    public CurriculumService(
        CurriculumRepository curriculumRepository,
        CurriculumMemberRepository curriculumMemberRepository,
        CurriculumMapper curriculumMapper,
        StudentCourseBalanceService studentCourseBalanceService,
        NumbersOfWeekService numbersOfWeekService,
        TemplateRepository templateRepository,
        SubjectService subjectService,
        TeachingMethodService teachingMethodService,
        TeacherRepository teacherRepository,
        StudentRepository studentRepository,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.curriculumRepository = curriculumRepository;
        this.curriculumMemberRepository = curriculumMemberRepository;
        this.curriculumMapper = curriculumMapper;
        this.studentCourseBalanceService = studentCourseBalanceService;
        this.numbersOfWeekService = numbersOfWeekService;
        this.templateRepository = templateRepository;
        this.subjectService = subjectService;
        this.teachingMethodService = teachingMethodService;
        this.teacherRepository = teacherRepository;
        this.studentRepository = studentRepository;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public CurriculumViewModal create(CurriculumCreateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            validateRequest(request.templateId(), request.subjectId(), request.teachingMethodId(), request.week(), request.startTime(), request.endTime(), request.teacherId(), request.studentIdList(), manageableDeptIds);
            return uuidRetryExecutor.executeWithUuid(id -> {
                Curriculum curriculum = curriculumMapper.toEntity(request);
                curriculum.setId(id);
                Curriculum saved = curriculumRepository.save(curriculum);
                replaceMembers(saved, request.teacherId(), request.studentIdList());
                return toViewModal(saved);
            });
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課表課程建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課表課程建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("課表課程建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public CurriculumViewModal get(UUID id) {
        return toViewModal(findOrThrowInScope(id, requireManageableDeptIds()));
    }

    @Transactional
    public List<CurriculumViewModal> list(UUID templateId) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        List<UUID> templateIds = resolveTemplateIdsInScope(templateId, manageableDeptIds);
        List<Curriculum> curriculums = templateIds.isEmpty()
            ? List.of()
            : curriculumRepository.findByTemplateIdInOrderByWeekAscStartTimeAsc(templateIds);
        return curriculums.stream().map(this::toViewModal).toList();
    }

    @Transactional
    public List<String> listAlertMessages() {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        List<AlertMessageView> alerts = studentCourseBalanceService.listAlertCandidates(manageableDeptIds);
        if (alerts.isEmpty()) {
            return List.of();
        }

        Map<UUID, String> subjectNameMap = subjectService.getNameMap(alerts.stream()
            .map(AlertMessageView::subjectId)
            .collect(Collectors.toSet()));
        Map<UUID, String> teachingMethodNameMap = teachingMethodService.getNameMap(alerts.stream()
            .map(AlertMessageView::teachingMethodId)
            .collect(Collectors.toSet()));
        Map<UUID, String> numbersOfWeekNameMap = numbersOfWeekService.getNameMap(alerts.stream()
            .map(AlertMessageView::latestNumbersOfWeekId)
            .collect(Collectors.toSet()));

        return alerts.stream()
            .map(alert -> {
                String numbersOfWeekName = alert.latestNumbersOfWeekId() == null
                    ? ""
                    : numbersOfWeekNameMap.getOrDefault(alert.latestNumbersOfWeekId(), alert.latestNumbersOfWeekId().toString());
                return "- " + alert.studentName()
                    + "的" + subjectNameMap.getOrDefault(alert.subjectId(), alert.subjectId().toString())
                    + "/" + teachingMethodNameMap.getOrDefault(alert.teachingMethodId(), alert.teachingMethodId().toString())
                    + "/" + numbersOfWeekName
                    + " 尚未安排";
            })
            .toList();
    }

    @Transactional
    public CurriculumViewModal update(UUID id, CurriculumUpdateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            Curriculum curriculum = findOrThrowInScope(id, manageableDeptIds);
            validateUpdateTemplateId(curriculum.getTemplateId(), request.templateId());
            validateRequest(curriculum.getTemplateId(), request.subjectId(), request.teachingMethodId(), request.week(), request.startTime(), request.endTime(), request.teacherId(), request.studentIdList(), manageableDeptIds);
            curriculumMapper.updateEntity(request, curriculum);
            Curriculum saved = curriculumRepository.save(curriculum);
            replaceMembers(saved, request.teacherId(), request.studentIdList());
            return toViewModal(saved);
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課表課程更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課表課程更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("課表課程更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Curriculum curriculum = findOrThrowInScope(id, requireManageableDeptIds());
        curriculumMemberRepository.deleteByCurriculumId(id);
        curriculumRepository.delete(curriculum);
    }

    @Transactional
    public List<Curriculum> findByTemplateId(UUID templateId) {
        return curriculumRepository.findByTemplateIdOrderByWeekAscStartTimeAsc(templateId);
    }

    @Transactional
    public List<CurriculumMember> findMembersByCurriculumId(UUID curriculumId) {
        return curriculumMemberRepository.findByCurriculumId(curriculumId);
    }

    private Curriculum findOrThrow(UUID id) {
        return curriculumRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到課表課程，id=" + id));
    }

    private Curriculum findOrThrowInScope(UUID id, Set<UUID> manageableDeptIds) {
        List<UUID> templateIds = resolveTemplateIdsInScope(null, manageableDeptIds);
        if (templateIds.isEmpty()) {
            throw new SecurityException("無權限存取此課表課程資料。id=" + id);
        }
        return curriculumRepository.findByIdAndTemplateIdIn(id, templateIds)
            .orElseThrow(() -> new SecurityException("無權限存取此課表課程資料。id=" + id));
    }

    private Set<UUID> requireManageableDeptIds() {
        Set<UUID> manageableDeptIds = DeptScopeContext.getDeptIds();
        if (manageableDeptIds.isEmpty()) {
            throw new SecurityException("目前角色沒有可管理的分部。");
        }
        return manageableDeptIds;
    }

    private void validateRequest(
        UUID templateId,
        UUID subjectId,
        UUID teachingMethodId,
        Integer week,
        java.time.LocalTime startTime,
        java.time.LocalTime endTime,
        UUID teacherId,
        List<UUID> studentIdList,
        Set<UUID> manageableDeptIds
    ) {
        Template template = findTemplateInScope(templateId, manageableDeptIds);
        subjectService.get(subjectId);
        teachingMethodService.get(teachingMethodId);
        validateWeekAndTime(week, startTime, endTime);
        teacherRepository.findById(teacherId)
            .orElseThrow(() -> new EntityNotFoundException("找不到老師，id=" + teacherId));
        loadStudents(studentIdList, template.getDeptId());
    }

    private void validateWeekAndTime(Integer week, java.time.LocalTime startTime, java.time.LocalTime endTime) {
        if (week == null || week < 1 || week > 7) {
            throw new IllegalArgumentException("week 必須介於 1 到 7");
        }
        if (startTime == null || endTime == null || !startTime.isBefore(endTime)) {
            throw new IllegalArgumentException("開始時間必須早於結束時間");
        }
    }

    private void validateUpdateTemplateId(UUID currentTemplateId, UUID requestTemplateId) {
        if (requestTemplateId != null && !currentTemplateId.equals(requestTemplateId)) {
            throw new IllegalArgumentException("templateId 不可修改");
        }
    }

    private void replaceMembers(Curriculum curriculum, UUID teacherId, List<UUID> studentIdList) {
        UUID curriculumId = curriculum.getId();
        curriculumMemberRepository.deleteByCurriculumId(curriculumId);

        Teacher teacher = teacherRepository.findById(teacherId)
            .orElseThrow(() -> new EntityNotFoundException("找不到老師，id=" + teacherId));
        UUID deptId = templateRepository.findById(curriculum.getTemplateId())
            .map(Template::getDeptId)
            .orElseThrow(() -> new EntityNotFoundException("找不到課表，id=" + curriculum.getTemplateId()));
        List<Student> students = loadStudents(studentIdList, deptId);

        uuidRetryExecutor.executeWithUuid(teacherMemberId -> {
            CurriculumMember teacherMember = new CurriculumMember();
            teacherMember.setId(teacherMemberId);
            teacherMember.setCurriculumId(curriculumId);
            teacherMember.setRole("Teacher");
            teacherMember.setPersonId(teacher.getId());
            teacherMember.setGradeId(null);
            curriculumMemberRepository.save(teacherMember);
            return teacherMember;
        });

        for (Student student : students) {
            uuidRetryExecutor.executeWithUuid(studentMemberId -> {
                CurriculumMember studentMember = new CurriculumMember();
                studentMember.setId(studentMemberId);
                studentMember.setCurriculumId(curriculumId);
                studentMember.setRole("Student");
                studentMember.setPersonId(student.getId());
                studentMember.setGradeId(student.getGradeId());
                return curriculumMemberRepository.save(studentMember);
            });
        }
    }

    private List<Student> loadStudents(List<UUID> studentIdList, UUID deptId) {
        List<UUID> uniqueIds = new ArrayList<>(new LinkedHashSet<>(studentIdList));
        List<Student> students = studentRepository.findAllById(uniqueIds);
        if (students.size() != uniqueIds.size()) {
            Map<UUID, Student> studentMap = students.stream().collect(Collectors.toMap(Student::getId, student -> student));
            for (UUID studentId : uniqueIds) {
                if (!studentMap.containsKey(studentId)) {
                    throw new EntityNotFoundException("找不到學生，id=" + studentId);
                }
            }
        }
        for (Student student : students) {
            if (!deptId.equals(student.getDeptId())) {
                throw new SecurityException("無權限操作此學生資料。studentId=" + student.getId());
            }
        }
        Map<UUID, Student> orderedMap = students.stream().collect(Collectors.toMap(Student::getId, student -> student));
        return uniqueIds.stream().map(orderedMap::get).toList();
    }

    private Template findTemplateInScope(UUID templateId, Set<UUID> manageableDeptIds) {
        return templateRepository.findByIdAndDeptIdIn(templateId, manageableDeptIds)
            .orElseThrow(() -> new SecurityException("無權限存取此課表資料。id=" + templateId));
    }

    private List<UUID> resolveTemplateIdsInScope(UUID templateId, Set<UUID> manageableDeptIds) {
        if (templateId != null) {
            return List.of(findTemplateInScope(templateId, manageableDeptIds).getId());
        }
        return templateRepository.findAll(
                Specification.where((root, query, cb) -> root.get("deptId").in(manageableDeptIds)),
                Sort.by(Sort.Direction.ASC, "createdAt")
            ).stream()
            .map(Template::getId)
            .toList();
    }

    private CurriculumViewModal toViewModal(Curriculum curriculum) {
        List<CurriculumMember> members = curriculumMemberRepository.findByCurriculumId(curriculum.getId());
        CurriculumMember teacherMember = members.stream()
            .filter(member -> "Teacher".equals(member.getRole()))
            .findFirst()
            .orElse(null);
        List<CurriculumMember> studentMembers = members.stream()
            .filter(member -> "Student".equals(member.getRole()))
            .toList();

        UUID teacherId = teacherMember == null ? null : teacherMember.getPersonId();
        String teacherName = teacherId == null
            ? null
            : teacherRepository.findById(teacherId).map(Teacher::getName).orElse(null);

        Map<UUID, Student> studentMap = studentRepository.findAllById(
            studentMembers.stream().map(CurriculumMember::getPersonId).toList()
        ).stream().collect(Collectors.toMap(Student::getId, student -> student, (left, right) -> left, LinkedHashMap::new));

        List<IdNameView> students = studentMembers.stream()
            .map(CurriculumMember::getPersonId)
            .map(studentMap::get)
            .filter(student -> student != null)
            .map(student -> new IdNameView(student.getId(), student.getName()))
            .toList();

        String templateName = templateRepository.findById(curriculum.getTemplateId()).map(Template::getName).orElse(null);
        return new CurriculumViewModal(
            curriculum.getId(),
            new IdNameView(curriculum.getTemplateId(), templateName),
            new IdNameView(curriculum.getSubjectId(), subjectService.get(curriculum.getSubjectId()).name()),
            new IdNameView(curriculum.getTeachingMethodId(), teachingMethodService.get(curriculum.getTeachingMethodId()).name()),
            curriculum.getWeek(),
            curriculum.getStartTime(),
            curriculum.getEndTime(),
            curriculum.getComment(),
            teacherId == null ? null : new IdNameView(teacherId, teacherName),
            students
        );
    }

}
