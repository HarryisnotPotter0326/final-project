package com.neo_morpheus.template_backend.app.TeacherLevel;

import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelCreateModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelCombinationViewModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelUpdateModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelViewModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Mapper.TeacherLevelMapper;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.TeacherLevelItem;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.NumbersOfWeek;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.NumbersOfWeekRepository;
import com.neo_morpheus.template_backend.common.CacheNames;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.CachePut;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class TeacherLevelService {

    private final TeacherLevelRepository teacherLevelRepository;
    private final TeacherLevelMapper teacherLevelMapper;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final NumbersOfWeekRepository numbersOfWeekRepository;

    public TeacherLevelService(
        TeacherLevelRepository teacherLevelRepository,
        TeacherLevelMapper teacherLevelMapper,
        UuidRetryExecutor uuidRetryExecutor,
        NumbersOfWeekRepository numbersOfWeekRepository
    ) {
        this.teacherLevelRepository = teacherLevelRepository;
        this.teacherLevelMapper = teacherLevelMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.numbersOfWeekRepository = numbersOfWeekRepository;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.TEACHER_LEVEL_SELECTIONS, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.TEACHER_LEVEL_BY_ID, key = "#result.id")
    })
    public TeacherLevelViewModal create(TeacherLevelCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                TeacherLevelItem teacherLevelItem = teacherLevelMapper.toEntity(request);
                teacherLevelItem.setId(id);
                TeacherLevelItem saved = teacherLevelRepository.save(teacherLevelItem);
                return teacherLevelMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("教師級別建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("教師級別建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("教師級別建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.TEACHER_LEVEL_BY_ID, key = "#id")
    public TeacherLevelViewModal get(UUID id) {
        TeacherLevelItem teacherLevelItem = findOrThrow(id);
        return teacherLevelMapper.toViewModal(teacherLevelItem);
    }

    @Transactional
    public Page<TeacherLevelViewModal> list(
        String name,
        String comment,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<TeacherLevelItem> spec = Specification.where(SpecUtils.<TeacherLevelItem>like("name", name))
            .and(SpecUtils.like("comment", comment))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt));

        return teacherLevelRepository.findAll(spec, pageable)
            .map(teacherLevelMapper::toViewModal);
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.TEACHER_LEVEL_SELECTIONS)
    public List<SelectionView> listSelections() {
        return teacherLevelRepository.findSelections();
    }

    @Transactional
    public List<TeacherLevelCombinationViewModal> listCombinationsByNumbersOfWeek(UUID id) {
        NumbersOfWeek numbersOfWeek = numbersOfWeekRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到周回數，id=" + id));

        int total;
        try {
            total = Integer.parseInt(numbersOfWeek.getValue());
        } catch (NumberFormatException ex) {
            throw new IllegalStateException("周回數 value 不是有效數字，id=" + id, ex);
        }

        if (total <= 0) {
            throw new IllegalStateException("周回數 value 必須大於 0，id=" + id);
        }

        List<TeacherLevelItem> teacherLevels = teacherLevelRepository.findAll(org.springframework.data.domain.Sort.by("name"));
        if (teacherLevels.isEmpty()) {
            return List.of();
        }

        List<TeacherLevelCombinationViewModal> result = new ArrayList<>();
        enumerateCombinations(teacherLevels, 0, total, new LinkedHashMap<>(), result);
        return result;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.TEACHER_LEVEL_SELECTIONS, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.TEACHER_LEVEL_BY_ID, key = "#id")
    })
    public TeacherLevelViewModal update(UUID id, TeacherLevelUpdateModal request) {
        try {
            TeacherLevelItem teacherLevelItem = findOrThrow(id);
            teacherLevelMapper.updateEntity(request, teacherLevelItem);
            TeacherLevelItem saved = teacherLevelRepository.save(teacherLevelItem);
            return teacherLevelMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("教師級別更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("教師級別更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("教師級別更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.TEACHER_LEVEL_BY_ID, key = "#id"),
        @CacheEvict(cacheNames = CacheNames.TEACHER_LEVEL_SELECTIONS, allEntries = true)
    })
    public void delete(UUID id) {
        TeacherLevelItem teacherLevelItem = findOrThrow(id);
        teacherLevelRepository.delete(teacherLevelItem);
    }

    private TeacherLevelItem findOrThrow(UUID id) {
        return teacherLevelRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到教師級別，id=" + id));
    }

    private void enumerateCombinations(
        List<TeacherLevelItem> teacherLevels,
        int index,
        int remaining,
        LinkedHashMap<UUID, Integer> current,
        List<TeacherLevelCombinationViewModal> result
    ) {
        TeacherLevelItem teacherLevel = teacherLevels.get(index);

        if (index == teacherLevels.size() - 1) {
            current.put(teacherLevel.getId(), remaining);
            result.add(new TeacherLevelCombinationViewModal(buildKey(teacherLevels, current), new LinkedHashMap<>(current)));
            current.remove(teacherLevel.getId());
            return;
        }

        for (int value = remaining; value >= 0; value--) {
            current.put(teacherLevel.getId(), value);
            enumerateCombinations(teacherLevels, index + 1, remaining - value, current, result);
        }
        current.remove(teacherLevel.getId());
    }

    private String buildKey(List<TeacherLevelItem> teacherLevels, Map<UUID, Integer> current) {
        List<String> parts = new ArrayList<>();
        for (TeacherLevelItem teacherLevel : teacherLevels) {
            Integer value = current.get(teacherLevel.getId());
            if (value != null && value > 0) {
                parts.add(teacherLevel.getName() + " x " + value);
            }
        }
        return String.join(", ", parts);
    }
}
