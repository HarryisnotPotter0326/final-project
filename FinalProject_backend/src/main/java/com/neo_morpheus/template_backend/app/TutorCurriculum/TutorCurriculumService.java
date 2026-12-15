package com.neo_morpheus.template_backend.app.TutorCurriculum;

import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.Template.TemplateRepository;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto.TutorCurriculumCreateModal;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto.TutorCurriculumUpdateModal;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto.TutorCurriculumViewModal;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Mapper.TutorCurriculumMapper;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.TutorCurriculum;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.IdNameView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class TutorCurriculumService {

    private final TutorCurriculumRepository tutorCurriculumRepository;
    private final TutorCurriculumMapper tutorCurriculumMapper;
    private final TemplateRepository templateRepository;
    private final TeacherRepository teacherRepository;
    private final UuidRetryExecutor uuidRetryExecutor;

    public TutorCurriculumService(
        TutorCurriculumRepository tutorCurriculumRepository,
        TutorCurriculumMapper tutorCurriculumMapper,
        TemplateRepository templateRepository,
        TeacherRepository teacherRepository,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.tutorCurriculumRepository = tutorCurriculumRepository;
        this.tutorCurriculumMapper = tutorCurriculumMapper;
        this.templateRepository = templateRepository;
        this.teacherRepository = teacherRepository;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public TutorCurriculumViewModal create(TutorCurriculumCreateModal request) {
        try {
            validateRequest(request.templateId(), request.teacherId(), request.week(), request.startTime(), request.endTime(), requireManageableDeptIds());
            return uuidRetryExecutor.executeWithUuid(id -> {
                TutorCurriculum tutorCurriculum = tutorCurriculumMapper.toEntity(request);
                tutorCurriculum.setId(id);
                TutorCurriculum saved = tutorCurriculumRepository.save(tutorCurriculum);
                return toViewModal(saved);
            });
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課表輔導建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課表輔導建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("課表輔導建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public TutorCurriculumViewModal get(UUID id) {
        return toViewModal(findOrThrowInScope(id, requireManageableDeptIds()));
    }

    @Transactional
    public List<TutorCurriculumViewModal> list(UUID templateId) {
        List<UUID> templateIds = resolveTemplateIdsInScope(templateId, requireManageableDeptIds());
        List<TutorCurriculum> tutorCurriculums = templateIds.isEmpty()
            ? List.of()
            : tutorCurriculumRepository.findByTemplateIdInOrderByWeekAscStartTimeAsc(templateIds);
        return tutorCurriculums.stream().map(this::toViewModal).toList();
    }

    @Transactional
    public TutorCurriculumViewModal update(UUID id, TutorCurriculumUpdateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            TutorCurriculum tutorCurriculum = findOrThrowInScope(id, manageableDeptIds);
            validateUpdateTemplateId(tutorCurriculum.getTemplateId(), request.templateId());
            validateRequest(tutorCurriculum.getTemplateId(), request.teacherId(), request.week(), request.startTime(), request.endTime(), manageableDeptIds);
            tutorCurriculumMapper.updateEntity(request, tutorCurriculum);
            return toViewModal(tutorCurriculumRepository.save(tutorCurriculum));
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課表輔導更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課表輔導更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("課表輔導更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        tutorCurriculumRepository.delete(findOrThrowInScope(id, requireManageableDeptIds()));
    }

    @Transactional
    public List<TutorCurriculum> findByTemplateId(UUID templateId) {
        return tutorCurriculumRepository.findByTemplateIdOrderByWeekAscStartTimeAsc(templateId);
    }

    private TutorCurriculum findOrThrow(UUID id) {
        return tutorCurriculumRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到課表輔導，id=" + id));
    }

    private TutorCurriculum findOrThrowInScope(UUID id, Set<UUID> manageableDeptIds) {
        List<UUID> templateIds = resolveTemplateIdsInScope(null, manageableDeptIds);
        if (templateIds.isEmpty()) {
            throw new SecurityException("無權限存取此課表輔導資料。id=" + id);
        }
        return tutorCurriculumRepository.findByIdAndTemplateIdIn(id, templateIds)
            .orElseThrow(() -> new SecurityException("無權限存取此課表輔導資料。id=" + id));
    }

    private void validateRequest(UUID templateId, UUID teacherId, Integer week, LocalTime startTime, LocalTime endTime, Set<UUID> manageableDeptIds) {
        findTemplateInScope(templateId, manageableDeptIds);
        teacherRepository.findById(teacherId)
            .orElseThrow(() -> new EntityNotFoundException("找不到老師，id=" + teacherId));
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

    private Set<UUID> requireManageableDeptIds() {
        Set<UUID> manageableDeptIds = DeptScopeContext.getDeptIds();
        if (manageableDeptIds.isEmpty()) {
            throw new SecurityException("目前角色沒有可管理的分部。");
        }
        return manageableDeptIds;
    }

    private TutorCurriculumViewModal toViewModal(TutorCurriculum tutorCurriculum) {
        String teacherName = teacherRepository.findById(tutorCurriculum.getTeacherId())
            .map(Teacher::getName)
            .orElse(null);
        String templateName = templateRepository.findById(tutorCurriculum.getTemplateId())
            .map(Template::getName)
            .orElse(null);
        return new TutorCurriculumViewModal(
            tutorCurriculum.getId(),
            new IdNameView(tutorCurriculum.getTemplateId(), templateName),
            new IdNameView(tutorCurriculum.getTeacherId(), teacherName),
            tutorCurriculum.getWeek(),
            tutorCurriculum.getStartTime(),
            tutorCurriculum.getEndTime(),
            tutorCurriculum.getComment()
        );
    }
}
