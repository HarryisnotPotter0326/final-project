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
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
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
        return calculateDetail(request).total();
    }

    @Transactional(readOnly = true)
    public WageDetail calculateDetail(HourlyWageCalculateModal request) {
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
        if (!studentIds.isEmpty()) {
            Set<UUID> scope = DeptScopeContext.getDeptIds();
            if (scope.isEmpty() || students.stream().anyMatch(student -> !scope.contains(student.getDeptId()))) {
                throw new SecurityException("無權限使用此學生資料計算時薪。");
            }
        }

        UUID teacherLevelId = teacher == null ? null : teacher.getTeacherLevelId();
        UUID teachingMethodId = resolveTeachingMethodId(students.size());
        List<UUID> gradeIds = students.stream().map(Student::getGradeId).toList();

        BigDecimal baseFee = lookupBaseFee(request.formal(), teacherLevelId, teachingMethodId, gradeIds);

        List<AppliedRaise> appliedRaises = new java.util.ArrayList<>();
        for (RaiseRule rule : raiseRuleRepository.findAll()) {
            if (matches(rule, request.teacherId(), uniqueStudentIds, request.formal(),
                teacherLevelId, request.subjectId())) {
                appliedRaises.add(new AppliedRaise(rule.getId(), describeRule(rule, teacher, students), rule.getAmount()));
            }
        }
        BigDecimal raiseTotal = appliedRaises.stream().map(AppliedRaise::amount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new WageDetail(baseFee, appliedRaises, baseFee.add(raiseTotal),
            baseFee.signum() == 0 ? "無適用基本費率" : null);
    }

    private String describeRule(RaiseRule rule, Teacher teacher, List<Student> students) {
        List<String> conditions = new java.util.ArrayList<>();
        if (rule.getTeacherId() != null) conditions.add("指定老師：" + (teacher == null ? "未知" : teacher.getName()));
        if (rule.getStudentId() != null) students.stream()
            .filter(student -> student.getId().equals(rule.getStudentId()))
            .findFirst().ifPresent(student -> conditions.add("指定學生：" + student.getName()));
        if (rule.getFormal() != null) conditions.add(rule.getFormal() + "課");
        if (rule.getTeacherLevelId() != null) conditions.add("指定教師等級");
        if (rule.getSubjectId() != null) conditions.add("指定科目");
        return conditions.isEmpty() ? "所有課程適用" : String.join("、", conditions);
    }

    public record AppliedRaise(UUID ruleId, String description, BigDecimal amount) {}
    public record WageDetail(BigDecimal baseFee, List<AppliedRaise> appliedRaises, BigDecimal total, String note) {}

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
