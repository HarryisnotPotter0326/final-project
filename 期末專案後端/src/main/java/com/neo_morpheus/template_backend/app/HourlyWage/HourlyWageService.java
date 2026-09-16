package com.neo_morpheus.template_backend.app.HourlyWage;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.BasicGuidanceFeeRepository;
import com.neo_morpheus.template_backend.app.HourlyWage.Domain.Dto.HourlyWageCalculateModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.RaiseRule;
import com.neo_morpheus.template_backend.app.RaiseRule.RaiseRuleRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.TeachingMethod;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodRepository;
import jakarta.persistence.EntityNotFoundException;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HourlyWageService {

    private static final String TEACHING_METHOD_ONE_TO_ONE = "一對一";
    private static final String TEACHING_METHOD_ONE_TO_TWO = "一對二";

    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final TeachingMethodRepository teachingMethodRepository;
    private final BasicGuidanceFeeRepository basicGuidanceFeeRepository;
    private final RaiseRuleRepository raiseRuleRepository;
    private final ObjectMapper objectMapper;

    public HourlyWageService(
        TeacherRepository teacherRepository,
        StudentRepository studentRepository,
        TeachingMethodRepository teachingMethodRepository,
        BasicGuidanceFeeRepository basicGuidanceFeeRepository,
        RaiseRuleRepository raiseRuleRepository,
        ObjectMapper objectMapper
    ) {
        this.teacherRepository = teacherRepository;
        this.studentRepository = studentRepository;
        this.teachingMethodRepository = teachingMethodRepository;
        this.basicGuidanceFeeRepository = basicGuidanceFeeRepository;
        this.raiseRuleRepository = raiseRuleRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public BigDecimal calculate(HourlyWageCalculateModal request) {
        List<UUID> studentIds = request.studentIds() == null ? List.of() : request.studentIds();
        Set<UUID> uniqueStudentIds = new HashSet<>(studentIds);
        if (uniqueStudentIds.size() != studentIds.size()) {
            throw new IllegalArgumentException("studentIds 不可重複");
        }

        Teacher teacher = request.teacherId() == null ? null
            : teacherRepository.findById(request.teacherId())
                .orElseThrow(() -> new EntityNotFoundException("找不到老師資料。id=" + request.teacherId()));

        List<Student> students = studentIds.isEmpty()
            ? List.of()
            : studentRepository.findAllById(studentIds);
        if (students.size() != studentIds.size()) {
            throw new EntityNotFoundException("有部分學生找不到。requested=" + studentIds);
        }

        UUID teacherLevelId = teacher == null ? null : teacher.getTeacherLevelId();
        UUID teachingMethodId = resolveTeachingMethodId(students.size());
        List<UUID> gradeIds = students.stream().map(Student::getGradeId).toList();

        BigDecimal baseFee = lookupBaseFee(request.formal(), teacherLevelId, teachingMethodId, gradeIds);

        BigDecimal raiseTotal = BigDecimal.ZERO;
        for (RaiseRule rule : raiseRuleRepository.findAll()) {
            if (matches(rule, request.teacherId(), uniqueStudentIds, request.formal(),
                teacherLevelId, request.subjectId())) {
                raiseTotal = raiseTotal.add(rule.getAmount());
            }
        }

        return baseFee.add(raiseTotal);
    }

    private boolean matches(
        RaiseRule rule,
        UUID ctxTeacherId,
        Set<UUID> ctxStudentIds,
        String ctxFormal,
        UUID ctxTeacherLevelId,
        UUID ctxSubjectId
    ) {
        if (rule.getTeacherId() != null && !rule.getTeacherId().equals(ctxTeacherId)) return false;
        if (rule.getStudentId() != null && !ctxStudentIds.contains(rule.getStudentId())) return false;
        if (rule.getFormal() != null && !rule.getFormal().equals(ctxFormal)) return false;
        if (rule.getTeacherLevelId() != null && !rule.getTeacherLevelId().equals(ctxTeacherLevelId)) return false;
        if (rule.getSubjectId() != null && !rule.getSubjectId().equals(ctxSubjectId)) return false;
        return true;
    }

    private UUID resolveTeachingMethodId(int studentCount) {
        String name = switch (studentCount) {
            case 1 -> TEACHING_METHOD_ONE_TO_ONE;
            case 2 -> TEACHING_METHOD_ONE_TO_TWO;
            default -> null;
        };
        if (name == null) return null;
        return teachingMethodRepository.findByName(name)
            .map(TeachingMethod::getId)
            .orElse(null);
    }

    private BigDecimal lookupBaseFee(
        String formal,
        UUID teacherLevelId,
        UUID teachingMethodId,
        List<UUID> gradeIds
    ) {
        if (formal == null || teacherLevelId == null || teachingMethodId == null || gradeIds.isEmpty()) {
            return BigDecimal.ZERO;
        }
        String gradesJson;
        try {
            gradesJson = objectMapper.writeValueAsString(gradeIds);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("無法序列化 gradeIds", ex);
        }
        return basicGuidanceFeeRepository
            .findFeeForHourlyWage(formal, teacherLevelId, teachingMethodId, gradesJson)
            .orElse(BigDecimal.ZERO);
    }
}
