package com.neo_morpheus.template_backend.app.Subject;

import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectCreateModal;
import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectUpdateModal;
import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectViewModal;
import com.neo_morpheus.template_backend.app.Subject.Domain.Mapper.SubjectMapper;
import com.neo_morpheus.template_backend.app.Subject.Domain.Subject;
import com.neo_morpheus.template_backend.common.CacheNames;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.CachePut;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class SubjectService {

    private final SubjectRepository subjectRepository;
    private final SubjectMapper subjectMapper;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final CacheManager cacheManager;

    public SubjectService(
        SubjectRepository subjectRepository,
        SubjectMapper subjectMapper,
        UuidRetryExecutor uuidRetryExecutor,
        CacheManager cacheManager
    ) {
        this.subjectRepository = subjectRepository;
        this.subjectMapper = subjectMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.cacheManager = cacheManager;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.SUBJECT_SELECTIONS, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.SUBJECT_BY_ID, key = "#result.id")
    })
    public SubjectViewModal create(SubjectCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                Subject subject = subjectMapper.toEntity(request);
                subject.setId(id);
                Subject saved = subjectRepository.save(subject);
                return subjectMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("科目建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("科目建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("科目建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.SUBJECT_BY_ID, key = "#id")
    public SubjectViewModal get(UUID id) {
        Subject subject = findOrThrow(id);
        return subjectMapper.toViewModal(subject);
    }

    @Transactional
    public Page<SubjectViewModal> list(
        String name,
        String comment,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<Subject> spec = Specification.where(SpecUtils.<Subject>like("name", name))
            .and(SpecUtils.like("comment", comment))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt));

        return subjectRepository.findAll(spec, pageable)
            .map(subjectMapper::toViewModal);
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.SUBJECT_SELECTIONS)
    public List<SelectionView> listSelections() {
        return subjectRepository.findSelections();
    }

    @Transactional
    public Map<UUID, String> getNameMap(Set<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return Map.of();
        }

        Cache cache = cacheManager.getCache(CacheNames.SUBJECT_BY_ID);
        Map<UUID, String> result = new HashMap<>();
        Set<UUID> misses = new LinkedHashSet<>();

        for (UUID id : ids) {
            String cachedName = extractCachedName(cache, id);
            if (cachedName != null) {
                result.put(id, cachedName);
                continue;
            }
            misses.add(id);
        }

        if (!misses.isEmpty()) {
            subjectRepository.findAllById(misses).forEach(subject -> {
                SubjectViewModal viewModal = subjectMapper.toViewModal(subject);
                result.put(subject.getId(), subject.getName());
                if (cache != null) {
                    cache.put(subject.getId(), viewModal);
                }
            });
        }

        return result;
    }

    private String extractCachedName(Cache cache, UUID id) {
        if (cache == null) {
            return null;
        }

        Cache.ValueWrapper wrapper = cache.get(id);
        if (wrapper == null) {
            return null;
        }

        Object cached = wrapper.get();
        if (cached instanceof SubjectViewModal subjectViewModal) {
            return subjectViewModal.name();
        }
        if (cached instanceof Map<?, ?> cachedMap) {
            Object name = cachedMap.get("name");
            return name instanceof String ? (String) name : null;
        }
        return null;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.SUBJECT_SELECTIONS, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.SUBJECT_BY_ID, key = "#id")
    })
    public SubjectViewModal update(UUID id, SubjectUpdateModal request) {
        try {
            Subject subject = findOrThrow(id);
            subjectMapper.updateEntity(request, subject);
            Subject saved = subjectRepository.save(subject);
            return subjectMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("科目更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("科目更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("科目更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.SUBJECT_BY_ID, key = "#id"),
        @CacheEvict(cacheNames = CacheNames.SUBJECT_SELECTIONS, allEntries = true)
    })
    public void delete(UUID id) {
        Subject subject = findOrThrow(id);
        subjectRepository.delete(subject);
    }

    private Subject findOrThrow(UUID id) {
        return subjectRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到科目，id=" + id));
    }
}
