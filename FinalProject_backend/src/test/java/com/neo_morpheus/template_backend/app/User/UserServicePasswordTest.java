package com.neo_morpheus.template_backend.app.User;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Dept.DeptRepository;
import com.neo_morpheus.template_backend.app.Role.RoleRepository;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserCreateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserResetPasswordModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserUpdateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Mapper.UserMapper;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import com.neo_morpheus.template_backend.app.User.Relation.UserRoleDeptRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeService;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.domain.UserStatus;
import com.neo_morpheus.template_backend.utils.PasswordHasher;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@ExtendWith(MockitoExtension.class)
class UserServicePasswordTest {
    @Mock private UserRepository userRepository;
    @Mock private UserMapper userMapper;
    @Mock private UserRoleDeptRepository userRoleDeptRepository;
    @Mock private RoleRepository roleRepository;
    @Mock private DeptRepository deptRepository;
    @Mock private DeptScopeService deptScopeService;

    private final PasswordHasher passwordHasher = new PasswordHasher(new BCryptPasswordEncoder());
    private UserService service;

    @BeforeEach
    void setUp() {
        service = new UserService(
            userRepository, userMapper, userRoleDeptRepository, roleRepository,
            deptRepository, new UuidRetryExecutor(), deptScopeService, passwordHasher
        );
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createStoresHashedPassword() {
        UUID roleId = UUID.randomUUID();
        UserCreateModal request = new UserCreateModal("王小明", "ming", "secret-1", null, roleId, List.of());
        User mapped = new User();
        mapped.setPassword(request.password());
        when(roleRepository.existsById(roleId)).thenReturn(true);
        when(userMapper.toEntity(request)).thenReturn(mapped);
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.create(request);

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).saveAndFlush(saved.capture());
        assertTrue(passwordHasher.isHashed(saved.getValue().getPassword()));
        assertTrue(passwordHasher.matches("secret-1", saved.getValue().getPassword()));
    }

    @Test
    void updateKeepsStoredHashWhenFormSendsItBackUnchanged() {
        String hashed = passwordHasher.hash("secret-1");
        User existing = prepareUpdate(hashed);

        service.update(existing.getId(), updateRequest(hashed));

        assertEquals(hashed, existing.getPassword());
    }

    @Test
    void updateHashesNewlyEnteredPassword() {
        User existing = prepareUpdate(passwordHasher.hash("secret-1"));

        service.update(existing.getId(), updateRequest("secret-2"));

        assertTrue(passwordHasher.isHashed(existing.getPassword()));
        assertTrue(passwordHasher.matches("secret-2", existing.getPassword()));
    }

    @Test
    void resetPasswordChecksOldPasswordAgainstHashAndStoresNewHash() {
        User existing = signedInUser(passwordHasher.hash("old-secret"));

        service.resetPassword(new UserResetPasswordModal("old-secret", "new-secret"));

        assertTrue(passwordHasher.isHashed(existing.getPassword()));
        assertTrue(passwordHasher.matches("new-secret", existing.getPassword()));
    }

    @Test
    void resetPasswordRejectsWrongOldPassword() {
        String hashed = passwordHasher.hash("old-secret");
        User existing = signedInUser(hashed);

        assertThrows(BadCredentialsException.class,
            () -> service.resetPassword(new UserResetPasswordModal("wrong-pass", "new-secret")));
        assertEquals(hashed, existing.getPassword());
    }

    private User prepareUpdate(String storedPassword) {
        User existing = new User();
        existing.setId(UUID.randomUUID());
        existing.setPassword(storedPassword);
        when(userRepository.findById(existing.getId())).thenReturn(Optional.of(existing));
        when(roleRepository.existsById(any())).thenReturn(true);
        // 模擬 MapStruct：非 null 欄位覆寫實體
        doAnswer(invocation -> {
            UserUpdateModal request = invocation.getArgument(0);
            User target = invocation.getArgument(1);
            target.setPassword(request.password());
            return null;
        }).when(userMapper).updateEntity(any(UserUpdateModal.class), any(User.class));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        return existing;
    }

    private UserUpdateModal updateRequest(String password) {
        return new UserUpdateModal("王小明", UserStatus.active, password, UUID.randomUUID(), List.of(), null);
    }

    private User signedInUser(String storedPassword) {
        User existing = new User();
        existing.setId(UUID.randomUUID());
        existing.setPassword(storedPassword);
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken(existing.getId().toString(), null, List.of()));
        when(userRepository.findById(existing.getId())).thenReturn(Optional.of(existing));
        return existing;
    }
}
