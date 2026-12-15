package com.neo_morpheus.template_backend.app.Permission;

import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionCreateModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionUpdateModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionViewModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Mapper.PermissionMapper;
import com.neo_morpheus.template_backend.common.ReactiveJsonCache;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.fasterxml.jackson.core.type.TypeReference;
import com.neo_morpheus.template_backend.app.Permission.Domain.Permission;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Service
public class PermissionService {

    private final PermissionRepository permissionRepository;
    private final PermissionMapper permissionMapper;
    private final ReactiveJsonCache cache;
    private final UuidRetryExecutor uuidRetryExecutor;

    public PermissionService(
        PermissionRepository permissionRepository,
        PermissionMapper permissionMapper,
        ReactiveJsonCache cache,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.permissionRepository = permissionRepository;
        this.permissionMapper = permissionMapper;
        this.cache = cache;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public PermissionViewModal create(PermissionCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                Permission permission = permissionMapper.toEntity(request);
                permission.setId(id);
                Permission saved = permissionRepository.save(permission);
                return permissionMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("權限建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("權限建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("權限建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public PermissionViewModal get(UUID id) {
        Permission permission = findOrThrow(id);
        return permissionMapper.toViewModal(permission);
    }

    @Transactional
    public Page<PermissionViewModal> list(Pageable pageable) {
        return permissionRepository.findAll(pageable)
            .map(permissionMapper::toViewModal);
    }

    @Transactional
    public Page<PermissionViewModal> listByModule(String module, Pageable pageable) {
        if (module == null || module.isBlank()) {
            return list(pageable);
        }
        return permissionRepository.findByModule(module, pageable)
            .map(permissionMapper::toViewModal);
    }

    @Transactional
    public PermissionViewModal update(UUID id, PermissionUpdateModal request) {
        try {
            Permission permission = findOrThrow(id);
            permissionMapper.updateEntity(request, permission);
            Permission saved = permissionRepository.save(permission);
            return permissionMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("權限更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("權限更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("權限更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Permission permission = findOrThrow(id);
        permissionRepository.delete(permission);
    }

    private Permission findOrThrow(UUID id) {
        return permissionRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到權限，id=" + id));
    }

    @Transactional
    public Set<Permission> fetchPermissions(List<UUID> permissionIds) {
        if (permissionIds.isEmpty()) {
            return new HashSet<>();
        }
        List<Permission> permissions = permissionRepository.findAllById(permissionIds);
        Set<UUID> foundIds = permissions.stream()
            .map(Permission::getId)
            .collect(java.util.stream.Collectors.toSet());
        List<UUID> missing = new ArrayList<>();
        for (UUID id : new HashSet<>(permissionIds)) {
            if (!foundIds.contains(id)) {
                missing.add(id);
            }
        }
        if (!missing.isEmpty()) {
            throw new EntityNotFoundException("找不到權限，ids=" + missing);
        }
        return new HashSet<>(permissions);
    }

    @Transactional
    public Mono<Set<Permission>> fetchPermissionsByUserIdAndRoleId(UUID userId, UUID roleId) {
        String cacheKey = "permissions:user:" + userId + ":role:" + roleId;
        return cache.get(
            cacheKey, 
            new TypeReference<Set<Permission>>() {}, 
            () -> Mono.fromCallable(() -> {
                Set<Permission> permissions = permissionRepository.findPermissionsByUserIdAndRoleId(userId, roleId);
                return new HashSet<>(permissions);
            }), 
            Duration.ofHours(1)
        );
    }
}
