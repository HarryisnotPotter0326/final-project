package com.neo_morpheus.template_backend.common.Annotation.Permission;

import java.util.Set;
import java.util.UUID;

import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.stereotype.Component;

import com.neo_morpheus.template_backend.app.Permission.PermissionService;
import com.neo_morpheus.template_backend.app.Permission.Domain.Permission;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;

@Aspect
@Component
public class PermissionAspect {
    private final PermissionService permissionService;

    public PermissionAspect(PermissionService permissionService) {
        this.permissionService = permissionService;
    }

    @Before("@annotation(requirePermission)")
    public void checkPermission(RequirePermission requirePermission) {
        UUID userId = SecurityContextUtil.getUserId();
        UUID roleId = SecurityContextUtil.getRoleId();

        if (userId == null || roleId == null) {
            throw new SecurityException("您尚未被授權.");
        }

        String requiredPermission = requirePermission.value();
        Set<Permission> userPermissions = permissionService
                .fetchPermissionsByUserIdAndRoleId(userId, roleId)
                .blockOptional()
                .orElseGet(Set::of);
        boolean hasPermission = userPermissions.stream()
                .anyMatch(permission -> requiredPermission.equals(permission.getCode()));
        
        if (!hasPermission) {
            throw new SecurityException("您沒有此功能的權限: " + requiredPermission);
        }
    }
}
