package com.neo_morpheus.template_backend.common.Annotation.Dept;

import java.util.Set;
import java.util.UUID;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

@Aspect
@Component
public class DeptScopeAspect {

    private final DeptScopeService deptScopeService;

    public DeptScopeAspect(DeptScopeService deptScopeService) {
        this.deptScopeService = deptScopeService;
    }

    @Around(
        "@annotation(com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire) || " +
        "@within(com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire)"
    )
    public Object applyDeptScope(ProceedingJoinPoint joinPoint) throws Throwable {
        Set<UUID> manageableDeptIds = deptScopeService.resolveDeptIdsForCurrentUserRole();
        if (manageableDeptIds.isEmpty()) {
            throw new SecurityException("User has no manageable departments in current role.");
        }

        DeptScopeContext.setDeptIds(manageableDeptIds);
        try {
            return joinPoint.proceed();
        } finally {
            DeptScopeContext.clear();
        }
    }
}
