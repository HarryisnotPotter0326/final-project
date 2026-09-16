package com.neo_morpheus.template_backend.common.Annotation.Dept;

import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import com.neo_morpheus.template_backend.app.User.Relation.UserRoleDeptRepository;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import java.util.List;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class DeptScopeService {

    private final UserRoleDeptRepository userRoleDeptRepository;
    private final DeptClosureRepository deptClosureRepository;

    public DeptScopeService(
        UserRoleDeptRepository userRoleDeptRepository,
        DeptClosureRepository deptClosureRepository
    ) {
        this.userRoleDeptRepository = userRoleDeptRepository;
        this.deptClosureRepository = deptClosureRepository;
    }

    public Set<UUID> resolveDeptIdsForCurrentUserRole() {
        List<UUID> assignedDeptIds = resolveAssignedDeptIdsForCurrentUserRole();
        if (assignedDeptIds.isEmpty()) {
            return Set.of();
        }

        LinkedHashSet<UUID> manageableDeptIds = new LinkedHashSet<>(assignedDeptIds);
        manageableDeptIds.addAll(deptClosureRepository.findDescendantIdsByAncestorIds(assignedDeptIds));
        return manageableDeptIds;
    }

    public List<UUID> resolveAssignedDeptIdsForCurrentUserRole() {
        UUID userId = SecurityContextUtil.getUserId();
        UUID roleId = SecurityContextUtil.getRoleId();

        if (userId == null || roleId == null) {
            return List.of();
        }

        return userRoleDeptRepository.findDeptIdsByUserIdAndRoleId(userId, roleId);
    }
}
