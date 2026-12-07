package com.neo_morpheus.template_backend.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.assertj.core.api.Assertions.assertThat;

import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * T-06 架構測試：BR-16 後端分層 Controller → Service → Repository；BR-12 @RequirePermission 覆蓋率。
 */
class LayeredArchitectureTest {
    private static final String ROOT = "com.neo_morpheus.template_backend";
    private static final Set<String> CONTROLLERS_WITHOUT_PERMISSION = Set.of("AuthController", "FrontendRouteAccessController");
    private static JavaClasses classes;

    @BeforeAll
    static void importClasses() {
        classes = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(ROOT);
    }

    @Test
    void BR16_controllers_do_not_depend_on_repositories_except_known_BillController_UserRepository() {
        // 已知例外，D 文件 5.1：BillController 直接使用 UserRepository
        DescribedPredicate<JavaClass> knownException = DescribedPredicate.describe(
            "已知例外 UserRepository（BillController，D 文件 5.1）",
            target -> target.getSimpleName().equals("UserRepository"));

        noClasses().that().haveSimpleNameEndingWith("Controller")
            .and().doNotHaveSimpleName("BillController")
            .should().dependOnClassesThat().haveSimpleNameEndingWith("Repository")
            .because("BR-16：Controller → Service → Repository")
            .check(classes);

        noClasses().that().haveSimpleName("BillController")
            .should().dependOnClassesThat(DescribedPredicate.and(
                JavaClass.Predicates.simpleNameEndingWith("Repository"),
                DescribedPredicate.not(knownException)))
            .because("BillController 只允許已知例外 UserRepository")
            .check(classes);
    }

    @Test
    void BR16_the_only_controller_repository_dependency_is_BillController_UserRepository() {
        Set<String> pairs = new TreeSet<>();
        for (JavaClass controller : classes) {
            if (!controller.getSimpleName().endsWith("Controller")) {
                continue;
            }
            controller.getDirectDependenciesFromSelf().stream()
                .map(dependency -> dependency.getTargetClass())
                .filter(target -> target.getSimpleName().endsWith("Repository"))
                .forEach(target -> pairs.add(controller.getSimpleName() + "→" + target.getSimpleName()));
        }
        assertThat(pairs).containsExactly("BillController→UserRepository");
    }

    @Test
    void BR16_services_do_not_depend_on_controllers() {
        noClasses().that().haveSimpleNameEndingWith("Service")
            .should().dependOnClassesThat().haveSimpleNameEndingWith("Controller")
            .because("BR-16：Service 不得依賴 Controller")
            .check(classes);
    }

    @Test
    void BR16_repositories_do_not_depend_on_services_or_controllers() {
        noClasses().that().haveSimpleNameEndingWith("Repository")
            .should().dependOnClassesThat().haveSimpleNameEndingWith("Service")
            .orShould().dependOnClassesThat().haveSimpleNameEndingWith("Controller")
            .check(classes);
    }

    @Test
    void BR12_every_rest_controller_except_auth_and_route_access_guards_every_handler_with_RequirePermission() {
        // @RequirePermission 的 @Target 只有 METHOD，PermissionAspect 也只攔截方法層級，因此逐一檢查 handler 方法
        List<JavaClass> restControllers = classes.stream()
            .filter(c -> c.isAnnotatedWith(RestController.class))
            .toList();
        assertThat(restControllers).hasSize(31);

        List<JavaClass> guarded = restControllers.stream()
            .filter(c -> !CONTROLLERS_WITHOUT_PERMISSION.contains(c.getSimpleName()))
            .toList();
        assertThat(guarded).hasSize(29);

        Set<String> unguarded = new TreeSet<>();
        for (JavaClass controller : guarded) {
            for (JavaMethod method : controller.getMethods()) {
                if (isHandler(method) && !method.isAnnotatedWith(RequirePermission.class)) {
                    unguarded.add(controller.getSimpleName() + "#" + method.getName());
                }
            }
        }
        assertThat(unguarded).as("缺少 @RequirePermission 的 handler 方法").isEmpty();

        Set<String> withPermission = guarded.stream()
            .filter(c -> c.getMethods().stream().anyMatch(m -> m.isAnnotatedWith(RequirePermission.class)))
            .map(JavaClass::getSimpleName)
            .collect(Collectors.toCollection(TreeSet::new));
        assertThat(withPermission).hasSize(29);
    }

    @Test
    void BR12_auth_and_route_access_controllers_have_no_RequirePermission() {
        for (JavaClass controller : classes) {
            if (CONTROLLERS_WITHOUT_PERMISSION.contains(controller.getSimpleName())) {
                assertThat(controller.getMethods())
                    .as(controller.getSimpleName())
                    .noneMatch(m -> m.isAnnotatedWith(RequirePermission.class));
            }
        }
    }

    private static boolean isHandler(JavaMethod method) {
        return method.isAnnotatedWith(GetMapping.class) || method.isAnnotatedWith(PostMapping.class)
            || method.isAnnotatedWith(PutMapping.class) || method.isAnnotatedWith(DeleteMapping.class)
            || method.isAnnotatedWith(PatchMapping.class) || method.isAnnotatedWith(RequestMapping.class);
    }
}
