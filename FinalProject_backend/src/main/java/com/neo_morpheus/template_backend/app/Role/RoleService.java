package com.neo_morpheus.template_backend.app.Role;

import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionViewModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Mapper.PermissionMapper;
import com.neo_morpheus.template_backend.app.Permission.Domain.Permission;
import com.neo_morpheus.template_backend.app.Permission.PermissionService;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleCreateModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleUpdateModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleViewModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Mapper.RoleMapper;
import com.neo_morpheus.template_backend.app.Role.Domain.Role;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.domain.Status;

import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Service
public class RoleService {

    private final RoleRepository roleRepository;
    private final RoleMapper roleMapper;
    private final PermissionMapper permissionMapper;
    private final PermissionService permissionService;
    private final UuidRetryExecutor uuidRetryExecutor;

    public RoleService(
        RoleRepository roleRepository,
        RoleMapper roleMapper,
        PermissionMapper permissionMapper,
        PermissionService permissionService,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.roleRepository = roleRepository;
        this.roleMapper = roleMapper;
        this.permissionMapper = permissionMapper;
        this.permissionService = permissionService;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public RoleViewModal create(RoleCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                Role role = roleMapper.toEntity(request);
                role.setId(id);
                Role saved = roleRepository.save(role);
                return roleMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("角色建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("角色建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("角色建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public RoleViewModal get(UUID id) {
        Role role = findOrThrow(id);
        return roleMapper.toViewModal(role);
    }

    @Transactional
    public Page<RoleViewModal> list(Pageable pageable) {
        return roleRepository.findAll(pageable)
            .map(roleMapper::toViewModal);
    }

    @Transactional
    public List<com.neo_morpheus.template_backend.common.SelectionView> listSelections() {
        return roleRepository.findSelections(Status.active);
    }

    @Transactional
    public RoleViewModal update(UUID id, RoleUpdateModal request) {
        try {
            Role role = findOrThrow(id);
            roleMapper.updateEntity(request, role);
            Role saved = roleRepository.save(role);
            return roleMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("角色更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("角色更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("角色更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Role role = findOrThrow(id);
        roleRepository.delete(role);
    }

    @Transactional
    public List<PermissionViewModal> listPermissions(UUID roleId) {
        Role role = findOrThrowWithGroupPermissions(roleId);
        return role.getGroup().getPermissions().stream()
            .map(permissionMapper::toViewModal)
            .toList();
    }

    @Transactional
    public List<PermissionViewModal> addPermissions(UUID roleId, List<UUID> permissionIds) {
        Role role = findOrThrowWithGroupPermissions(roleId);
        java.util.Set<Permission> permissions = permissionService.fetchPermissions(permissionIds);
        role.getGroup().getPermissions().addAll(permissions);
        roleRepository.save(role);
        return role.getGroup().getPermissions().stream()
            .map(permissionMapper::toViewModal)
            .toList();
    }

    @Transactional
    public List<PermissionViewModal> replacePermissions(UUID roleId, List<UUID> permissionIds) {
        Role role = findOrThrowWithGroupPermissions(roleId);
        java.util.Set<Permission> permissions = permissionService.fetchPermissions(permissionIds);
        role.getGroup().getPermissions().clear();
        role.getGroup().getPermissions().addAll(permissions);
        roleRepository.save(role);
        return role.getGroup().getPermissions().stream()
            .map(permissionMapper::toViewModal)
            .toList();
    }

    @Transactional
    public List<PermissionViewModal> removePermissions(UUID roleId, List<UUID> permissionIds) {
        Role role = findOrThrowWithGroupPermissions(roleId);
        java.util.Set<Permission> permissions = permissionService.fetchPermissions(permissionIds);
        role.getGroup().getPermissions().removeAll(permissions);
        roleRepository.save(role);
        return role.getGroup().getPermissions().stream()
            .map(permissionMapper::toViewModal)
            .toList();
    }

    private Role findOrThrow(UUID id) {
        return roleRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到角色，id=" + id));
    }

    private Role findOrThrowWithGroupPermissions(UUID id) {
        return roleRepository.findByIdWithGroupPermissions(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到角色，id=" + id));
    }
}
