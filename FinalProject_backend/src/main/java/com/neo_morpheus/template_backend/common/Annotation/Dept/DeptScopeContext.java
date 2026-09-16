package com.neo_morpheus.template_backend.common.Annotation.Dept;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

public final class DeptScopeContext {

    private static final ThreadLocal<Set<UUID>> DEPT_IDS = new ThreadLocal<>();

    private DeptScopeContext() {
    }

    public static void setDeptIds(Set<UUID> deptIds) {
        DEPT_IDS.set(Collections.unmodifiableSet(new HashSet<>(deptIds)));
    }

    public static Set<UUID> getDeptIds() {
        Set<UUID> deptIds = DEPT_IDS.get();
        return deptIds == null ? Collections.emptySet() : deptIds;
    }

    public static void clear() {
        DEPT_IDS.remove();
    }
}
