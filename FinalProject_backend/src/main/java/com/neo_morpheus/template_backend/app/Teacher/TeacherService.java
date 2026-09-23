package com.neo_morpheus.template_backend.app.Teacher;

import com.neo_morpheus.template_backend.app.Course.CourseAttendRepository;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherCreateModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherSearchModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherUpdateModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherViewModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Mapper.TeacherMapper;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.TeacherLevel.TeacherLevelRepository;
import com.neo_morpheus.template_backend.app.TeacherLevel.TeacherLevelService;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Service
public class TeacherService {

    private final TeacherRepository teacherRepository;
    private final TeacherMapper teacherMapper;
    private final TeacherLevelRepository teacherLevelRepository;
    private final TeacherLevelService teacherLevelService;
    private final CourseAttendRepository courseAttendRepository;
    private final UuidRetryExecutor uuidRetryExecutor;

    public TeacherService(
        TeacherRepository teacherRepository,
        TeacherMapper teacherMapper,
        TeacherLevelRepository teacherLevelRepository,
        TeacherLevelService teacherLevelService,
        CourseAttendRepository courseAttendRepository,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.teacherRepository = teacherRepository;
        this.teacherMapper = teacherMapper;
        this.teacherLevelRepository = teacherLevelRepository;
        this.teacherLevelService = teacherLevelService;
        this.courseAttendRepository = courseAttendRepository;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public TeacherViewModel create(TeacherCreateModel request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                ensureNationalIdUniqueOnCreate(request.nationalId());
                ensureTeacherLevelExists(request.teacherLevelId());
                Teacher teacher = teacherMapper.toEntity(request);
                teacher.setId(id);
                Teacher saved = saveTeacher(teacher);
                return teacherMapper.toViewModel(saved, resolveTeacherLevelName(saved.getTeacherLevelId()));
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("教師建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("教師建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("教師建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public TeacherViewModel get(UUID id) {
        Teacher teacher = findOrThrow(id);
        return teacherMapper.toViewModel(teacher, resolveTeacherLevelName(teacher.getTeacherLevelId()));
    }

    @Transactional
    public Page<TeacherSearchModel> list(
        String name,
        LocalDate hireDateStart,
        LocalDate hireDateEnd,
        LocalDate trainingDateStart,
        LocalDate trainingDateEnd,
        Pageable pageable
    ) {
        validateDateRange(hireDateStart, hireDateEnd, "hireDate");
        validateDateRange(trainingDateStart, trainingDateEnd, "trainingDate");
        String keyword = name == null ? "" : name.trim();

        Page<Teacher> page = teacherRepository.search(
            keyword,
            hireDateStart,
            hireDateEnd,
            trainingDateStart,
            trainingDateEnd,
            pageable
        );

        Map<UUID, String> teacherLevelNameMap = findTeacherLevelNameMap(page.getContent());

        return page.map(teacher -> teacherMapper.toSearchModel(
            teacher,
            teacherLevelNameMap.get(teacher.getTeacherLevelId())
        ));
    }

    @Transactional
    public List<SelectionView> listSelections() {
        return teacherRepository.findSelections();
    }

    @Transactional
    public List<SelectionView> listCourseSelections(LocalDate date, LocalTime startTime, LocalTime endTime) {
        if (date == null) {
            throw new IllegalArgumentException("date 不可為空");
        }
        if (startTime == null || endTime == null || !startTime.isBefore(endTime)) {
            throw new IllegalArgumentException("開始時間必須早於結束時間");
        }
        Set<UUID> occupiedTeacherIds = courseAttendRepository.findOccupiedTeacherIdsByCourseTime(date, startTime, endTime);
        return teacherRepository.findSelections().stream()
            .filter(selection -> !occupiedTeacherIds.contains(selection.key()))
            .toList();
    }

    @Transactional
    public TeacherViewModel update(UUID id, TeacherUpdateModel request) {
        try {
            Teacher teacher = findOrThrow(id);
            ensureNationalIdUniqueOnUpdate(request.nationalId(), id);
            ensureTeacherLevelExists(request.teacherLevelId());
            teacherMapper.updateEntity(request, teacher);
            Teacher saved = saveTeacher(teacher);
            return teacherMapper.toViewModel(saved, resolveTeacherLevelName(saved.getTeacherLevelId()));
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("教師更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("教師更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("教師更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Teacher teacher = findOrThrow(id);
        teacherRepository.delete(teacher);
    }

    private Teacher findOrThrow(UUID id) {
        return teacherRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到教師，id=" + id));
    }

    private void ensureNationalIdUniqueOnCreate(String nationalId) {
        if (teacherRepository.existsByNationalId(nationalId)) {
            throw new IllegalArgumentException("身分證/居留證字號已存在");
        }
    }

    private void ensureNationalIdUniqueOnUpdate(String nationalId, UUID id) {
        if (teacherRepository.existsByNationalIdAndIdNot(nationalId, id)) {
            throw new IllegalArgumentException("身分證/居留證字號已存在");
        }
    }

    private void ensureTeacherLevelExists(UUID teacherLevelId) {
        if (teacherLevelId != null && !teacherLevelRepository.existsById(teacherLevelId)) {
            throw new EntityNotFoundException("找不到教師級別，id=" + teacherLevelId);
        }
    }

    private Teacher saveTeacher(Teacher teacher) {
        try {
            return teacherRepository.save(teacher);
        } catch (DataIntegrityViolationException ex) {
            if (isNationalIdUniqueConstraintViolation(ex)) {
                throw new IllegalArgumentException("身分證/居留證字號已存在");
            }
            throw ex;
        }
    }

    private boolean isNationalIdUniqueConstraintViolation(DataIntegrityViolationException ex) {
        if (ex.getMessage() == null) {
            return false;
        }
        return ex.getMessage().contains("uk_teacher_national_id");
    }

    private void validateDateRange(LocalDate start, LocalDate end, String fieldName) {
        if (start != null && end != null && start.isAfter(end)) {
            throw new IllegalArgumentException(fieldName + " 起始日期不得晚於結束日期");
        }
    }

    private String resolveTeacherLevelName(UUID teacherLevelId) {
        if (teacherLevelId == null) {
            return null;
        }
        try {
            return teacherLevelService.get(teacherLevelId).name();
        } catch (EntityNotFoundException ex) {
            return null;
        }
    }

    private Map<UUID, String> findTeacherLevelNameMap(List<Teacher> teachers) {
        Map<UUID, String> allTeacherLevels = teacherLevelService.listSelections().stream()
            .map(this::normalizeSelectionView)
            .collect(Collectors.toMap(SelectionView::key, SelectionView::value, (left, right) -> left));

        if (allTeacherLevels.isEmpty()) {
            return Map.of();
        }

        return teachers.stream()
            .map(Teacher::getTeacherLevelId)
            .filter(id -> id != null)
            .distinct()
            .filter(allTeacherLevels::containsKey)
            .collect(Collectors.toMap(id -> id, allTeacherLevels::get, (left, right) -> left));
    }

    private SelectionView normalizeSelectionView(Object selection) {
        if (selection instanceof SelectionView selectionView) {
            return selectionView;
        }
        if (selection instanceof LinkedHashMap<?, ?> cachedMap) {
            Object key = cachedMap.get("key");
            Object value = cachedMap.get("value");
            if (key instanceof UUID uuid && value instanceof String text) {
                return new SelectionView(uuid, text);
            }
        }
        throw new IllegalStateException("快取中的教師級別選項格式不正確");
    }
}
