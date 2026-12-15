package com.neo_morpheus.template_backend.app.TeachingMethod;

import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodCreateModal;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodUpdateModal;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodViewModal;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Mapper.TeachingMethodMapper;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.TeachingMethod;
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
public class TeachingMethodService {

    private final TeachingMethodRepository teachingMethodRepository;
    private final TeachingMethodMapper teachingMethodMapper;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final CacheManager cacheManager;

    public TeachingMethodService(
        TeachingMethodRepository teachingMethodRepository,
        TeachingMethodMapper teachingMethodMapper,
        UuidRetryExecutor uuidRetryExecutor,
        CacheManager cacheManager
    ) {
        this.teachingMethodRepository = teachingMethodRepository;
        this.teachingMethodMapper = teachingMethodMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.cacheManager = cacheManager;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.TEACHING_METHOD_SELECTIONS, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.TEACHING_METHOD_BY_ID, key = "#result.id")
    })
    public TeachingMethodViewModal create(TeachingMethodCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                TeachingMethod teachingMethod = teachingMethodMapper.toEntity(request);
                teachingMethod.setId(id);
                TeachingMethod saved = teachingMethodRepository.save(teachingMethod);
                return teachingMethodMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("教學方式建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("教學方式建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("教學方式建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.TEACHING_METHOD_BY_ID, key = "#id")
    public TeachingMethodViewModal get(UUID id) {
        TeachingMethod teachingMethod = findOrThrow(id);
        return teachingMethodMapper.toViewModal(teachingMethod);
    }

    @Transactional
    public Page<TeachingMethodViewModal> list(
        String name,
        String comment,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<TeachingMethod> spec = Specification.where(SpecUtils.<TeachingMethod>like("name", name))
            .and(SpecUtils.like("comment", comment))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt));

        return teachingMethodRepository.findAll(spec, pageable)
            .map(teachingMethodMapper::toViewModal);
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.TEACHING_METHOD_SELECTIONS)
    public List<SelectionView> listSelections() {
        return teachingMethodRepository.findSelections();
    }

    @Transactional
    public Map<UUID, String> getNameMap(Set<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return Map.of();
        }

        Cache cache = cacheManager.getCache(CacheNames.TEACHING_METHOD_BY_ID);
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
            teachingMethodRepository.findAllById(misses).forEach(teachingMethod -> {
                TeachingMethodViewModal viewModal = teachingMethodMapper.toViewModal(teachingMethod);
                result.put(teachingMethod.getId(), teachingMethod.getName());
                if (cache != null) {
                    cache.put(teachingMethod.getId(), viewModal);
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
        if (cached instanceof TeachingMethodViewModal teachingMethodViewModal) {
            return teachingMethodViewModal.name();
        }
        if (cached instanceof Map<?, ?> cachedMap) {
            Object name = cachedMap.get("name");
            return name instanceof String ? (String) name : null;
        }
        return null;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.TEACHING_METHOD_SELECTIONS, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.TEACHING_METHOD_BY_ID, key = "#id")
    })
    public TeachingMethodViewModal update(UUID id, TeachingMethodUpdateModal request) {
        try {
            TeachingMethod teachingMethod = findOrThrow(id);
            teachingMethodMapper.updateEntity(request, teachingMethod);
            TeachingMethod saved = teachingMethodRepository.save(teachingMethod);
            return teachingMethodMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("教學方式更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("教學方式更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("教學方式更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.TEACHING_METHOD_BY_ID, key = "#id"),
        @CacheEvict(cacheNames = CacheNames.TEACHING_METHOD_SELECTIONS, allEntries = true)
    })
    public void delete(UUID id) {
        TeachingMethod teachingMethod = findOrThrow(id);
        teachingMethodRepository.delete(teachingMethod);
    }

    private TeachingMethod findOrThrow(UUID id) {
        return teachingMethodRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到教學方式，id=" + id));
    }
}
