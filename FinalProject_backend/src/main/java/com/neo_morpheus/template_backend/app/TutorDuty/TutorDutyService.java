package com.neo_morpheus.template_backend.app.TutorDuty;

import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.Template.TemplateRepository;
import com.neo_morpheus.template_backend.app.TutorCurriculum.TutorCurriculumRepository;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyAttendViewModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyAttendanceBatchUpdateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyAttendanceUpdateItemModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyCreateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyUpdateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyViewModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.TutorDutyAttend;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Mapper.TutorDutyMapper;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.TutorDuty;
import com.neo_morpheus.template_backend.common.AttendanceStatus;
import com.neo_morpheus.template_backend.common.AttendanceType;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Service
public class TutorDutyService {

    private final TutorDutyRepository tutorDutyRepository;
    private final TutorDutyAttendRepository tutorDutyAttendRepository;
    private final TutorDutyMapper tutorDutyMapper;
    private final TemplateRepository templateRepository;
    private final TutorCurriculumRepository tutorCurriculumRepository;
    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final UuidRetryExecutor uuidRetryExecutor;

    public TutorDutyService(
        TutorDutyRepository tutorDutyRepository,
        TutorDutyAttendRepository tutorDutyAttendRepository,
        TutorDutyMapper tutorDutyMapper,
        TemplateRepository templateRepository,
        TutorCurriculumRepository tutorCurriculumRepository,
        TeacherRepository teacherRepository,
        StudentRepository studentRepository,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.tutorDutyRepository = tutorDutyRepository;
        this.tutorDutyAttendRepository = tutorDutyAttendRepository;
        this.tutorDutyMapper = tutorDutyMapper;
        this.templateRepository = templateRepository;
        this.tutorCurriculumRepository = tutorCurriculumRepository;
        this.teacherRepository = teacherRepository;
        this.studentRepository = studentRepository;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public TutorDutyViewModal create(TutorDutyCreateModal request) {
        try {
            validateRequest(request.templateId(), request.tutorCurriculumId(), request.teacherId(), request.date(), request.startTime(), request.endTime());
            return uuidRetryExecutor.executeWithUuid(id -> {
                TutorDuty tutorDuty = tutorDutyMapper.toEntity(request);
                tutorDuty.setId(id);
                return toViewModal(tutorDutyRepository.save(tutorDuty));
            });
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課程輔導建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課程輔導建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("課程輔導建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public TutorDutyViewModal get(UUID id) {
        return toViewModal(findOrThrow(id));
    }

    @Transactional
    public Page<TutorDutyViewModal> list(UUID teacherId, LocalDate dateFrom, LocalDate dateTo, Pageable pageable) {
        return tutorDutyRepository.search(teacherId, dateFrom, dateTo, pageable)
            .map(this::toViewModal);
    }

    @Transactional
    public TutorDutyViewModal update(UUID id, TutorDutyUpdateModal request) {
        try {
            validateRequest(request.templateId(), request.tutorCurriculumId(), request.teacherId(), request.date(), request.startTime(), request.endTime());
            TutorDuty tutorDuty = findOrThrow(id);
            tutorDutyMapper.updateEntity(request, tutorDuty);
            return toViewModal(tutorDutyRepository.save(tutorDuty));
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課程輔導更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課程輔導更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("課程輔導更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public List<TutorDutyAttendViewModal> updateAttendance(TutorDutyAttendanceBatchUpdateModal request) {
        UUID tutorId = request.tutorId();
        TutorDuty tutorDuty = findOrThrow(tutorId);
        List<TutorDutyAttendanceUpdateItemModal> updates = request.updates();
        List<TutorDutyAttend> existingAttends = tutorDutyAttendRepository.findByTutorDutyId(tutorId);
        Map<String, TutorDutyAttend> attendMap = new HashMap<>();
        for (TutorDutyAttend attend : existingAttends) {
            attendMap.put(buildAttendanceKey(attend.getRole(), attend.getPersonId()), attend);
        }

        Set<String> requestKeys = new LinkedHashSet<>();
        List<TutorDutyAttend> toSave = new ArrayList<>();

        for (TutorDutyAttendanceUpdateItemModal item : updates) {
            validateAttendanceItem(item);
            AttendanceType normalizedRole = item.type();
            String key = buildAttendanceKey(normalizedRole, item.personId());
            if (!requestKeys.add(key)) {
                throw new IllegalArgumentException("簽到名單不可重複。type=" + item.type() + ", personId=" + item.personId());
            }
            TutorDutyAttend attend = attendMap.get(key);
            if (attend == null) {
                attend = createTutorDutyAttend(tutorDuty, normalizedRole, item.personId());
            }
            attend.setAttendStatus(item.status());
            attend.setAttendHours(item.hours().setScale(2));
            toSave.add(attend);
        }

        List<TutorDutyAttend> saved = tutorDutyAttendRepository.saveAll(toSave);
        Map<UUID, String> teacherNameMap = loadTeacherNameMap(saved.stream()
            .filter(attend -> AttendanceType.Teacher == attend.getRole())
            .map(TutorDutyAttend::getPersonId)
            .collect(Collectors.toSet()));
        Map<UUID, String> studentNameMap = loadStudentNameMap(saved.stream()
            .filter(attend -> AttendanceType.Student == attend.getRole())
            .map(TutorDutyAttend::getPersonId)
            .collect(Collectors.toSet()));

        return saved.stream()
            .map(attend -> toAttendViewModal(attend, teacherNameMap, studentNameMap))
            .toList();
    }

    @Transactional
    public void delete(UUID id) {
        tutorDutyRepository.delete(findOrThrow(id));
    }

    @Transactional
    public List<TutorDuty> findByDateBetween(LocalDate startDate, LocalDate endDate) {
        return tutorDutyRepository.findByDateBetween(startDate, endDate);
    }

    private TutorDuty findOrThrow(UUID id) {
        return tutorDutyRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到課程輔導，id=" + id));
    }

    private void validateRequest(
        UUID templateId,
        UUID tutorCurriculumId,
        UUID teacherId,
        LocalDate date,
        LocalTime startTime,
        LocalTime endTime
    ) {
        if (templateId != null && !templateRepository.existsById(templateId)) {
            throw new EntityNotFoundException("找不到課表，id=" + templateId);
        }
        if (tutorCurriculumId != null && !tutorCurriculumRepository.existsById(tutorCurriculumId)) {
            throw new EntityNotFoundException("找不到課表輔導，id=" + tutorCurriculumId);
        }
        teacherRepository.findById(teacherId)
            .orElseThrow(() -> new EntityNotFoundException("找不到老師，id=" + teacherId));
        if (date == null) {
            throw new IllegalArgumentException("date 不可為空");
        }
        if (startTime == null || endTime == null || !startTime.isBefore(endTime)) {
            throw new IllegalArgumentException("開始時間必須早於結束時間");
        }
    }

    private void validateAttendanceItem(TutorDutyAttendanceUpdateItemModal item) {
        if (item.type() == null) {
            throw new IllegalArgumentException("type 不可為空");
        }
        if (item.status() == null) {
            throw new IllegalArgumentException("status 不可為空");
        }
        if (item.hours() == null || item.hours().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("hours 不可小於 0");
        }
    }

    private TutorDutyAttend createTutorDutyAttend(TutorDuty tutorDuty, AttendanceType role, UUID personId) {
        if (AttendanceType.Teacher == role) {
            if (!tutorDuty.getTeacherId().equals(personId)) {
                throw new IllegalArgumentException("teacher personId 必須等於 tutor duty 的 teacherId");
            }
            Teacher teacher = teacherRepository.findById(personId)
                .orElseThrow(() -> new EntityNotFoundException("找不到老師，id=" + personId));
            return uuidRetryExecutor.executeWithUuid(id -> {
                TutorDutyAttend attend = new TutorDutyAttend();
                attend.setId(id);
                attend.setTutorDutyId(tutorDuty.getId());
                attend.setRole(role);
                attend.setPersonId(teacher.getId());
                attend.setGradeId(null);
                attend.setAttendStatus(AttendanceStatus.未點名);
                attend.setAttendHours(BigDecimal.ZERO.setScale(2));
                return attend;
            });
        }

        Student student = studentRepository.findById(personId)
            .orElseThrow(() -> new EntityNotFoundException("找不到學生，id=" + personId));
        return uuidRetryExecutor.executeWithUuid(id -> {
            TutorDutyAttend attend = new TutorDutyAttend();
            attend.setId(id);
            attend.setTutorDutyId(tutorDuty.getId());
            attend.setRole(role);
            attend.setPersonId(student.getId());
            attend.setGradeId(student.getGradeId());
            attend.setAttendStatus(AttendanceStatus.未點名);
            attend.setAttendHours(BigDecimal.ZERO.setScale(2));
            return attend;
        });
    }

    private String buildAttendanceKey(AttendanceType role, UUID personId) {
        return role + ":" + personId;
    }

    private TutorDutyViewModal toViewModal(TutorDuty tutorDuty) {
        String teacherName = teacherRepository.findById(tutorDuty.getTeacherId())
            .map(Teacher::getName)
            .orElse(null);
        return new TutorDutyViewModal(
            tutorDuty.getId(),
            tutorDuty.getTemplateId(),
            tutorDuty.getTutorCurriculumId(),
            tutorDuty.getTeacherId(),
            teacherName,
            tutorDuty.getDate(),
            tutorDuty.getStartTime(),
            tutorDuty.getEndTime(),
            tutorDuty.getComment()
        );
    }

    private TutorDutyAttendViewModal toAttendViewModal(
        TutorDutyAttend attend,
        Map<UUID, String> teacherNameMap,
        Map<UUID, String> studentNameMap
    ) {
        String personName = AttendanceType.Teacher == attend.getRole()
            ? teacherNameMap.get(attend.getPersonId())
            : studentNameMap.get(attend.getPersonId());
        return new TutorDutyAttendViewModal(
            attend.getId(),
            attend.getRole(),
            attend.getPersonId(),
            personName,
            attend.getGradeId(),
            attend.getAttendStatus(),
            attend.getAttendHours()
        );
    }

    private Map<UUID, String> loadTeacherNameMap(Set<UUID> teacherIds) {
        if (teacherIds.isEmpty()) {
            return Map.of();
        }
        return teacherRepository.findAllById(teacherIds).stream()
            .collect(Collectors.toMap(Teacher::getId, Teacher::getName, (left, right) -> left, LinkedHashMap::new));
    }

    private Map<UUID, String> loadStudentNameMap(Set<UUID> studentIds) {
        if (studentIds.isEmpty()) {
            return Map.of();
        }
        return studentRepository.findAllById(studentIds).stream()
            .collect(Collectors.toMap(Student::getId, Student::getName, (left, right) -> left, LinkedHashMap::new));
    }
}
