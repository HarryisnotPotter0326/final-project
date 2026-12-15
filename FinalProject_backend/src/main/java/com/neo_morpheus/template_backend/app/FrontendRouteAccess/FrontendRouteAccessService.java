package com.neo_morpheus.template_backend.app.FrontendRouteAccess;

import com.neo_morpheus.template_backend.app.Dept.DeptRepository;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dept;
import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import com.neo_morpheus.template_backend.app.FrontendRouteAccess.Domain.FrontendRouteAccessRule;
import com.neo_morpheus.template_backend.app.FrontendRouteAccess.Domain.Dto.FrontendRouteAccessViewModal.FrontendRouteAccessContextViewModal;
import com.neo_morpheus.template_backend.app.FrontendRouteAccess.Domain.Dto.FrontendRouteAccessViewModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Role;
import com.neo_morpheus.template_backend.app.Role.RoleRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class FrontendRouteAccessService {

    private static final String SYSTEM_ADMIN_ROLE_NAME = "系統管理員";

    private final FrontendRouteAccessRepository frontendRouteAccessRepository;
    private final RoleRepository roleRepository;
    private final DeptRepository deptRepository;
    private final DeptClosureRepository deptClosureRepository;

    public FrontendRouteAccessService(
        FrontendRouteAccessRepository frontendRouteAccessRepository,
        RoleRepository roleRepository,
        DeptRepository deptRepository,
        DeptClosureRepository deptClosureRepository
    ) {
        this.frontendRouteAccessRepository = frontendRouteAccessRepository;
        this.roleRepository = roleRepository;
        this.deptRepository = deptRepository;
        this.deptClosureRepository = deptClosureRepository;
    }

    public FrontendRouteAccessViewModal resolve(UUID deptId) {
        UUID userId = SecurityContextUtil.getUserId();
        UUID roleId = SecurityContextUtil.getRoleId();
        if (roleId == null) {
            throw new SecurityException("Current role is required.");
        }

        Set<UUID> manageableDeptIds = DeptScopeContext.getDeptIds();
        if (deptId != null) {
            if (!manageableDeptIds.contains(deptId)) {
                throw new SecurityException("Department is outside current role scope.");
            }
        }

        UUID effectiveDeptId = deptId != null ? deptId : resolveDefaultDeptId(manageableDeptIds);
        FrontendRouteAccessContextViewModal context = buildContext(userId, roleId, effectiveDeptId);

        if (SYSTEM_ADMIN_ROLE_NAME.equals(context.roleName())) {
            return new FrontendRouteAccessViewModal(
                null,
                effectiveDeptId,
                roleId,
                context,
                fullAccessConfig(context.deptLevel())
            );
        }

        return frontendRouteAccessRepository.findBestMatch(deptId, roleId)
            .map(rule -> toView(rule, context))
            .orElseGet(() -> new FrontendRouteAccessViewModal(
                null,
                effectiveDeptId,
                roleId,
                context,
                defaultAccessConfig(context.deptLevel())
            ));
    }

    private FrontendRouteAccessViewModal toView(
        FrontendRouteAccessRule rule,
        FrontendRouteAccessContextViewModal context
    ) {
        return new FrontendRouteAccessViewModal(
            rule.getId(),
            rule.getDeptId(),
            rule.getRoleId(),
            context,
            rule.getConfig()
        );
    }

    private UUID resolveDefaultDeptId(Set<UUID> manageableDeptIds) {
        if (manageableDeptIds == null || manageableDeptIds.isEmpty()) {
            return null;
        }

        return manageableDeptIds.stream()
            .min((left, right) -> Integer.compare(
                deptClosureRepository.findLevelByDeptId(left),
                deptClosureRepository.findLevelByDeptId(right)
            ))
            .orElse(null);
    }

    private FrontendRouteAccessContextViewModal buildContext(UUID userId, UUID roleId, UUID deptId) {
        Optional<Role> role = roleRepository.findById(roleId);
        Optional<Dept> dept = deptId == null ? Optional.empty() : deptRepository.findById(deptId);
        Integer deptLevel = deptId == null ? null : deptClosureRepository.findLevelByDeptId(deptId);

        return new FrontendRouteAccessContextViewModal(
            userId,
            roleId,
            role.map(Role::getName).orElse(null),
            deptId,
            dept.map(Dept::getName).orElse(null),
            deptLevel
        );
    }

    private Map<String, Object> fullAccessConfig(Integer deptLevel) {
        Map<String, Object> actions = Map.of(
            "create", true,
            "view", true,
            "edit", true,
            "delete", true,
            "export", true
        );

        Map<String, Object> pages = new LinkedHashMap<>();
        for (String page : pageKeys()) {
            pages.put(page, Map.of(
                "visible", true,
                "actions", actions
            ));
        }
        pages.put("home", Map.of(
            "visible", true,
            "dashboard", Map.of(
                "variant", dashboardVariant(deptLevel)
            )
        ));

        return Map.of(
            "menus", menuConfig(true),
            "pages", pages
        );
    }

    private Map<String, Object> defaultAccessConfig(Integer deptLevel) {
        return Map.of(
            "menus", menuConfig(false),
            "pages", Map.of(
                "home", Map.of(
                    "visible", true,
                    "dashboard", Map.of(
                        "variant", dashboardVariant(deptLevel)
                    )
                )
            )
        );
    }

    private Map<String, Object> menuConfig(boolean visible) {
        Map<String, Object> menus = new LinkedHashMap<>();
        for (String menu : menuKeys()) {
            menus.put(menu, visible);
        }
        menus.put("home", true);
        return menus;
    }

    private String dashboardVariant(Integer deptLevel) {
        return deptLevel != null && deptLevel == 1 ? "HEADQUARTERS" : "DEPT";
    }

    private String[] menuKeys() {
        return new String[] {
            "home",
            "assistants",
            "departments",
            "schools",
            "subjects",
            "grades",
            "tuitionDrafts",
            "teachers",
            "raiseRules",
            "students",
            "courseTemplates",
            "courses",
            "paymentDashboard",
            "semesterTransfer"
        };
    }

    private String[] pageKeys() {
        return new String[] {
            "home",
            "assistants",
            "departments",
            "schools",
            "subjects",
            "grades",
            "tuitionDrafts",
            "teachers",
            "raiseRules",
            "students",
            "courseTemplates",
            "courses",
            "paymentDashboard",
            "semesterTransfer"
        };
    }
}
