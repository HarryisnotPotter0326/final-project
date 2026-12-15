package com.neo_morpheus.template_backend.app.NumbersOfWeek;

import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekCreateModal;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekUpdateModal;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekViewModal;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Mapper.NumbersOfWeekMapper;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.NumbersOfWeek;
import com.neo_morpheus.template_backend.common.CacheNames;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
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
public class NumbersOfWeekService {

    private final NumbersOfWeekRepository numbersOfWeekRepository;
    private final NumbersOfWeekMapper numbersOfWeekMapper;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final CacheManager cacheManager;

    public NumbersOfWeekService(
        NumbersOfWeekRepository numbersOfWeekRepository,
        NumbersOfWeekMapper numbersOfWeekMapper,
        UuidRetryExecutor uuidRetryExecutor,
        CacheManager cacheManager
    ) {
        this.numbersOfWeekRepository = numbersOfWeekRepository;
        this.numbersOfWeekMapper = numbersOfWeekMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.cacheManager = cacheManager;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.NUMBERS_OF_WEEK_SELECTIONS, allEntries = true),
        @CacheEvict(cacheNames = CacheNames.NUMBERS_OF_WEEK_VALUE_MAP, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.NUMBERS_OF_WEEK_BY_ID, key = "#result.id")
    })
    public NumbersOfWeekViewModal create(NumbersOfWeekCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                NumbersOfWeek numbersOfWeek = numbersOfWeekMapper.toEntity(request);
                numbersOfWeek.setId(id);
                NumbersOfWeek saved = numbersOfWeekRepository.save(numbersOfWeek);
                return numbersOfWeekMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("周回數建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("周回數建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("周回數建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.NUMBERS_OF_WEEK_BY_ID, key = "#id")
    public NumbersOfWeekViewModal get(UUID id) {
        NumbersOfWeek numbersOfWeek = findOrThrow(id);
        return numbersOfWeekMapper.toViewModal(numbersOfWeek);
    }

    @Transactional
    public Page<NumbersOfWeekViewModal> list(
        String name,
        String comment,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<NumbersOfWeek> spec = Specification.where(SpecUtils.<NumbersOfWeek>like("name", name))
            .and(SpecUtils.like("comment", comment))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt));

        return numbersOfWeekRepository.findAll(spec, pageable)
            .map(numbersOfWeekMapper::toViewModal);
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.NUMBERS_OF_WEEK_SELECTIONS)
    public List<SelectionView> listSelections() {
        return numbersOfWeekRepository.findSelections();
    }

    @Transactional
    @Cacheable(cacheNames = CacheNames.NUMBERS_OF_WEEK_VALUE_MAP)
    public Map<UUID, String> getValueMap() {
        Map<UUID, String> result = new LinkedHashMap<>();
        numbersOfWeekRepository.findAllOrderByCreatedAtAsc()
            .forEach(numbersOfWeek -> result.put(numbersOfWeek.getId(), numbersOfWeek.getValue()));
        return result;
    }

    @Transactional
    public Map<UUID, String> getNameMap(Set<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return Map.of();
        }

        Cache cache = cacheManager.getCache(CacheNames.NUMBERS_OF_WEEK_BY_ID);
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
            numbersOfWeekRepository.findAllById(misses).forEach(numbersOfWeek -> {
                NumbersOfWeekViewModal viewModal = numbersOfWeekMapper.toViewModal(numbersOfWeek);
                result.put(numbersOfWeek.getId(), numbersOfWeek.getName());
                if (cache != null) {
                    cache.put(numbersOfWeek.getId(), viewModal);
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
        if (cached instanceof NumbersOfWeekViewModal numbersOfWeekViewModal) {
            return numbersOfWeekViewModal.name();
        }
        if (cached instanceof Map<?, ?> cachedMap) {
            Object name = cachedMap.get("name");
            return name instanceof String ? (String) name : null;
        }
        return null;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.NUMBERS_OF_WEEK_SELECTIONS, allEntries = true),
        @CacheEvict(cacheNames = CacheNames.NUMBERS_OF_WEEK_VALUE_MAP, allEntries = true)
    }, put = {
        @CachePut(cacheNames = CacheNames.NUMBERS_OF_WEEK_BY_ID, key = "#id")
    })
    public NumbersOfWeekViewModal update(UUID id, NumbersOfWeekUpdateModal request) {
        try {
            NumbersOfWeek numbersOfWeek = findOrThrow(id);
            numbersOfWeekMapper.updateEntity(request, numbersOfWeek);
            NumbersOfWeek saved = numbersOfWeekRepository.save(numbersOfWeek);
            return numbersOfWeekMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("周回數更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("周回數更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("周回數更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheNames.NUMBERS_OF_WEEK_BY_ID, key = "#id"),
        @CacheEvict(cacheNames = CacheNames.NUMBERS_OF_WEEK_SELECTIONS, allEntries = true),
        @CacheEvict(cacheNames = CacheNames.NUMBERS_OF_WEEK_VALUE_MAP, allEntries = true)
    })
    public void delete(UUID id) {
        NumbersOfWeek numbersOfWeek = findOrThrow(id);
        numbersOfWeekRepository.delete(numbersOfWeek);
    }

    private NumbersOfWeek findOrThrow(UUID id) {
        return numbersOfWeekRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到周回數，id=" + id));
    }
}
