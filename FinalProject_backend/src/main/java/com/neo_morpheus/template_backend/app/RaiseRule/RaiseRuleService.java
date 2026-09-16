package com.neo_morpheus.template_backend.app.RaiseRule;

import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleCreateModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleUpdateModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleViewModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Mapper.RaiseRuleMapper;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.RaiseRule;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.Subject.Domain.Subject;
import com.neo_morpheus.template_backend.app.Subject.SubjectRepository;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.TeacherLevelItem;
import com.neo_morpheus.template_backend.app.TeacherLevel.TeacherLevelRepository;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class RaiseRuleService {

    private final RaiseRuleRepository raiseRuleRepository;
    private final RaiseRuleMapper raiseRuleMapper;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final TeacherLevelRepository teacherLevelRepository;
    private final SubjectRepository subjectRepository;

    public RaiseRuleService(
        RaiseRuleRepository raiseRuleRepository,
        RaiseRuleMapper raiseRuleMapper,
        UuidRetryExecutor uuidRetryExecutor,
        TeacherRepository teacherRepository,
        StudentRepository studentRepository,
        TeacherLevelRepository teacherLevelRepository,
        SubjectRepository subjectRepository
    ) {
        this.raiseRuleRepository = raiseRuleRepository;
        this.raiseRuleMapper = raiseRuleMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.teacherRepository = teacherRepository;
        this.studentRepository = studentRepository;
        this.teacherLevelRepository = teacherLevelRepository;
        this.subjectRepository = subjectRepository;
    }

    @Transactional
    public RaiseRuleViewModal create(RaiseRuleCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                RaiseRule raiseRule = raiseRuleMapper.toEntity(request);
                raiseRule.setId(id);
                RaiseRule saved = raiseRuleRepository.save(raiseRule);
                return toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("建立加薪規則失敗，請確認資料是否正確", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("建立加薪規則失敗，請確認欄位格式是否正確", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("建立加薪規則失敗，請稍後再試", ex);
        }
    }

    @Transactional
    public RaiseRuleViewModal get(UUID id) {
        return toViewModal(findOrThrow(id));
    }

    @Transactional
    public Page<RaiseRuleViewModal> list(
        UUID teacherId,
        UUID studentId,
        String formal,
        UUID teacherLevelId,
        UUID subjectId,
        Pageable pageable
    ) {
        Specification<RaiseRule> spec = Specification
            .where(SpecUtils.<RaiseRule>equal("teacherId", teacherId))
            .and(SpecUtils.equal("studentId", studentId))
            .and(SpecUtils.equal("formal", formal))
            .and(SpecUtils.equal("teacherLevelId", teacherLevelId))
            .and(SpecUtils.equal("subjectId", subjectId));

        Page<RaiseRule> page = raiseRuleRepository.findAll(spec, pageable);
        RaiseRuleNameMaps names = loadNameMaps(page.getContent());

        return page.map(rule -> toViewModal(rule, names));
    }

    @Transactional
    public RaiseRuleViewModal update(UUID id, RaiseRuleUpdateModal request) {
        try {
            RaiseRule raiseRule = findOrThrow(id);
            raiseRuleMapper.updateEntity(request, raiseRule);
            // 條件欄位允許被「清空」回 null —— mapper 設定為 IGNORE，所以 null 不會覆寫。
            // 因此 update 時若呼叫端想把欄位改回「不限」，需直接設值。
            raiseRule.setTeacherId(request.teacherId());
            raiseRule.setStudentId(request.studentId());
            raiseRule.setFormal(request.formal());
            raiseRule.setTeacherLevelId(request.teacherLevelId());
            raiseRule.setSubjectId(request.subjectId());
            RaiseRule saved = raiseRuleRepository.save(raiseRule);
            return toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("更新加薪規則失敗，請確認資料是否正確。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("更新加薪規則失敗，請確認欄位格式是否正確。id=" + id, ex.getConstraintViolations());
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("更新加薪規則失敗，請稍後再試。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        RaiseRule raiseRule = findOrThrow(id);
        raiseRuleRepository.delete(raiseRule);
    }

    private RaiseRule findOrThrow(UUID id) {
        return raiseRuleRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到加薪規則資料。id=" + id));
    }

    private RaiseRuleViewModal toViewModal(RaiseRule rule) {
        return toViewModal(rule, loadNameMaps(java.util.List.of(rule)));
    }

    private RaiseRuleViewModal toViewModal(RaiseRule rule, RaiseRuleNameMaps names) {
        return new RaiseRuleViewModal(
            rule.getId(),
            rule.getTeacherId(),
            findName(names.teacherNames(), rule.getTeacherId()),
            rule.getStudentId(),
            findName(names.studentNames(), rule.getStudentId()),
            rule.getFormal(),
            rule.getTeacherLevelId(),
            findName(names.teacherLevelNames(), rule.getTeacherLevelId()),
            rule.getSubjectId(),
            findName(names.subjectNames(), rule.getSubjectId()),
            rule.getAmount()
        );
    }

    private String findName(Map<UUID, String> names, UUID id) {
        if (id == null) return null;
        return names.get(id);
    }

    private RaiseRuleNameMaps loadNameMaps(java.util.List<RaiseRule> rules) {
        Set<UUID> teacherIds = rules.stream()
            .map(RaiseRule::getTeacherId)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
        Set<UUID> studentIds = rules.stream()
            .map(RaiseRule::getStudentId)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
        Set<UUID> teacherLevelIds = rules.stream()
            .map(RaiseRule::getTeacherLevelId)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
        Set<UUID> subjectIds = rules.stream()
            .map(RaiseRule::getSubjectId)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());

        return new RaiseRuleNameMaps(
            findTeacherNames(teacherIds),
            findStudentNames(studentIds),
            findTeacherLevelNames(teacherLevelIds),
            findSubjectNames(subjectIds)
        );
    }

    private Map<UUID, String> findTeacherNames(Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        return teacherRepository.findAllById(ids).stream()
            .collect(Collectors.toMap(Teacher::getId, Teacher::getName));
    }

    private Map<UUID, String> findStudentNames(Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        return studentRepository.findAllById(ids).stream()
            .collect(Collectors.toMap(Student::getId, Student::getName));
    }

    private Map<UUID, String> findTeacherLevelNames(Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        return teacherLevelRepository.findAllById(ids).stream()
            .collect(Collectors.toMap(TeacherLevelItem::getId, TeacherLevelItem::getName));
    }

    private Map<UUID, String> findSubjectNames(Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        return subjectRepository.findAllById(ids).stream()
            .collect(Collectors.toMap(Subject::getId, Subject::getName));
    }

    private record RaiseRuleNameMaps(
        Map<UUID, String> teacherNames,
        Map<UUID, String> studentNames,
        Map<UUID, String> teacherLevelNames,
        Map<UUID, String> subjectNames
    ) {}
}
