package com.neo_morpheus.template_backend.app.Grade;

import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeCreateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeUpdateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeViewModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
import com.neo_morpheus.template_backend.app.Grade.Domain.Mapper.GradeMapper;
import com.neo_morpheus.template_backend.common.CacheNames;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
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
public class GradeService {

    private final GradeRepository gradeRepository;
    private final GradeMapper gradeMapper;
    private final UuidRetryExecutor uuidRetryExecutor;

    public GradeService(
        GradeRepository gradeRepository,
        GradeMapper gradeMapper,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.gradeRepository = gradeRepository;
        this.gradeMapper = gradeMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.GRADE_SELECTIONS, allEntries = true),
        @CacheEvict(cacheNames = CacheNames.GRADE_ORDERED_LIST, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.GRADE_BY_ID, key = "#result.id")
    })
    public GradeViewModal create(GradeCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                Grade grade = gradeMapper.toEntity(request);
                grade.setId(id);
                Grade saved = gradeRepository.saveAndFlush(grade);
                return gradeMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            if (isOrderUniqueConstraintViolation(ex)) {
                throw duplicateOrder(request.order());
            }
            throw new DataIntegrityViolationException("年級建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("年級建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("年級建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.GRADE_BY_ID, key = "#id")
    public GradeViewModal get(UUID id) {
        Grade grade = findOrThrow(id);
        return gradeMapper.toViewModal(grade);
    }

    @Transactional
    public Page<GradeViewModal> list(
        String name,
        String comment,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<Grade> spec = Specification.where(SpecUtils.<Grade>like("name", name))
            .and(SpecUtils.like("comment", comment))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt));

        return gradeRepository.findAll(spec, pageable)
            .map(gradeMapper::toViewModal);
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.GRADE_SELECTIONS)
    public List<SelectionView> listSelections() {
        return gradeRepository.findSelections();
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.GRADE_ORDERED_LIST)
    public List<GradeViewModal> listOrdered() {
        return gradeRepository.findAllByOrderBySortOrderAsc().stream()
            .map(gradeMapper::toViewModal)
            .collect(Collectors.toCollection(ArrayList::new));
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.GRADE_SELECTIONS, allEntries = true),
        @CacheEvict(cacheNames = CacheNames.GRADE_ORDERED_LIST, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.GRADE_BY_ID, key = "#id")
    })
    public GradeViewModal update(UUID id, GradeUpdateModal request) {
        try {
            Grade grade = findOrThrow(id);
            gradeMapper.updateEntity(request, grade);
            Grade saved = gradeRepository.saveAndFlush(grade);
            return gradeMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            if (isOrderUniqueConstraintViolation(ex)) {
                throw duplicateOrder(request.order());
            }
            throw new DataIntegrityViolationException("年級更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("年級更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("年級更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.GRADE_BY_ID, key = "#id"),
        @CacheEvict(cacheNames = CacheNames.GRADE_SELECTIONS, allEntries = true),
        @CacheEvict(cacheNames = CacheNames.GRADE_ORDERED_LIST, allEntries = true)
    })
    public void delete(UUID id) {
        Grade grade = findOrThrow(id);
        gradeRepository.delete(grade);
    }

    private Grade findOrThrow(UUID id) {
        return gradeRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到年級，id=" + id));
    }

    private IllegalArgumentException duplicateOrder(Integer order) {
        return new IllegalArgumentException("升級排序 " + order + " 已被其他年級使用，請輸入其他數字。");
    }

    private boolean isOrderUniqueConstraintViolation(Throwable error) {
        Throwable current = error;
        while (current != null) {
            String message = current.getMessage();
            if (message != null && message.contains("uk_grade_order")) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }
}
