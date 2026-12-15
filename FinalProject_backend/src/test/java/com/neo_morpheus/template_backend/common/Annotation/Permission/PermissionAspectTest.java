package com.neo_morpheus.template_backend.common.Annotation.Permission;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import com.neo_morpheus.template_backend.app.Permission.PermissionService;
import com.neo_morpheus.template_backend.app.Permission.Domain.Permission;

import reactor.core.publisher.Mono;

class PermissionAspectTest {

    private static final UUID USER_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID ROLE_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final RequirePermission REQUIRED_PERMISSION = permissionAnnotation();

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void rejectsMissingUserWithoutQueryingPermissions() {
        FakePermissionService permissions = new FakePermissionService(Set.of());
        PermissionAspect aspect = new PermissionAspect(permissions);

        assertThrows(SecurityException.class, () -> aspect.checkPermission(REQUIRED_PERMISSION));
        assertEquals(0, permissions.fetchCount);
    }

    @Test
    void rejectsMissingRoleWithoutQueryingPermissions() {
        setAuthentication(false);
        FakePermissionService permissions = new FakePermissionService(Set.of());
        PermissionAspect aspect = new PermissionAspect(permissions);

        assertThrows(SecurityException.class, () -> aspect.checkPermission(REQUIRED_PERMISSION));
        assertEquals(0, permissions.fetchCount);
    }

    @Test
    void rejectsEmptyPermissionSet() {
        setAuthentication(true);
        PermissionAspect aspect = new PermissionAspect(new FakePermissionService(Set.of()));

        assertThrows(SecurityException.class, () -> aspect.checkPermission(REQUIRED_PERMISSION));
    }

    @Test
    void rejectsEmptyPermissionPublisher() {
        setAuthentication(true);
        PermissionAspect aspect = new PermissionAspect(new FakePermissionService(null));

        assertThrows(SecurityException.class, () -> aspect.checkPermission(REQUIRED_PERMISSION));
    }

    @Test
    void allowsMatchingPermissionWithoutWritingPermissionDataToStdout() {
        setAuthentication(true);
        Permission permission = new Permission();
        permission.setCode("STUDENT:READ");
        PermissionAspect aspect = new PermissionAspect(new FakePermissionService(Set.of(permission)));
        PrintStream originalOut = System.out;
        ByteArrayOutputStream captured = new ByteArrayOutputStream();
        System.setOut(new PrintStream(captured));
        try {
            assertDoesNotThrow(() -> aspect.checkPermission(REQUIRED_PERMISSION));
        } finally {
            System.setOut(originalOut);
        }

        assertEquals("", captured.toString());
    }

    @Test
    void rejectsNonMatchingPermission() {
        setAuthentication(true);
        Permission permission = new Permission();
        permission.setCode("STUDENT:UPDATE");
        PermissionAspect aspect = new PermissionAspect(new FakePermissionService(Set.of(permission)));

        assertThrows(SecurityException.class, () -> aspect.checkPermission(REQUIRED_PERMISSION));
    }

    private static void setAuthentication(boolean includeRole) {
        UsernamePasswordAuthenticationToken authentication =
            new UsernamePasswordAuthenticationToken(USER_ID.toString(), null, Set.of());
        if (includeRole) {
            authentication.setDetails(Map.of("role", ROLE_ID.toString()));
        }
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    private static RequirePermission permissionAnnotation() {
        try {
            return SecuredOperation.class.getDeclaredMethod("run").getAnnotation(RequirePermission.class);
        } catch (NoSuchMethodException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static class SecuredOperation {
        @RequirePermission("STUDENT:READ")
        void run() {}
    }

    private static class FakePermissionService extends PermissionService {
        private final Set<Permission> permissions;
        private int fetchCount;

        FakePermissionService(Set<Permission> permissions) {
            super(null, null, null, null);
            this.permissions = permissions;
        }

        @Override
        public Mono<Set<Permission>> fetchPermissionsByUserIdAndRoleId(UUID userId, UUID roleId) {
            fetchCount++;
            return permissions == null ? Mono.empty() : Mono.just(permissions);
        }
    }
}
