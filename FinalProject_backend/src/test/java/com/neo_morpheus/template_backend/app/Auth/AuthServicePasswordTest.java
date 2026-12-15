package com.neo_morpheus.template_backend.app.Auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthLoginRequest;
import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthTokenPair;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import com.neo_morpheus.template_backend.app.User.UserRepository;
import com.neo_morpheus.template_backend.domain.UserStatus;
import com.neo_morpheus.template_backend.utils.JwtUtils;
import com.neo_morpheus.template_backend.utils.MailUtils;
import com.neo_morpheus.template_backend.utils.PasswordHasher;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.data.redis.core.ReactiveValueOperations;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import reactor.core.publisher.Mono;

@ExtendWith(MockitoExtension.class)
class AuthServicePasswordTest {
    @Mock private UserRepository userRepository;
    @Mock private ReactiveStringRedisTemplate redis;
    @Mock private ReactiveValueOperations<String, String> valueOps;
    @Mock private JwtUtils jwtUtils;
    @Mock private MailUtils mailUtils;
    @Mock private AuthLoginAuditService authLoginAuditService;

    private final PasswordHasher passwordHasher = new PasswordHasher(new BCryptPasswordEncoder());
    private AuthService service;

    @BeforeEach
    void setUp() {
        service = new AuthService(
            userRepository, redis, jwtUtils, mailUtils,
            5, 15, 6, 10, false, "APP", "", "",
            authLoginAuditService, passwordHasher
        );
        lenient().when(redis.opsForValue()).thenReturn(valueOps);
        lenient().when(valueOps.get(anyString())).thenReturn(Mono.empty());
        lenient().when(valueOps.increment(anyString())).thenReturn(Mono.just(1L));
        lenient().when(redis.expire(anyString(), any(Duration.class))).thenReturn(Mono.just(true));
        lenient().when(redis.delete(anyString())).thenReturn(Mono.just(1L));
        lenient().when(jwtUtils.generateAccessToken(any())).thenReturn("access-token");
        lenient().when(jwtUtils.generateRefreshToken(any())).thenReturn("refresh-token");
    }

    private User activeUser(String storedPassword) {
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setAccount("staff01");
        user.setName("行政人員");
        user.setPassword(storedPassword);
        user.setStatus(UserStatus.active);
        when(userRepository.findByAccount("staff01")).thenReturn(Optional.of(user));
        return user;
    }

    @Test
    void loginAcceptsHashedPasswordWithoutRehashing() {
        String hashed = passwordHasher.hash("secret-1");
        User user = activeUser(hashed);

        AuthTokenPair tokens = service.login(new AuthLoginRequest("staff01", "secret-1", null, null));

        assertEquals("access-token", tokens.accessToken());
        assertEquals(hashed, user.getPassword());
    }

    @Test
    void loginUpgradesLegacyPlaintextPasswordToHash() {
        User user = activeUser("legacy-pass");

        service.login(new AuthLoginRequest("staff01", "legacy-pass", null, null));

        assertTrue(passwordHasher.isHashed(user.getPassword()));
        assertTrue(passwordHasher.matches("legacy-pass", user.getPassword()));
    }

    @Test
    void loginRejectsWrongPasswordAndRecordsFailure() {
        String hashed = passwordHasher.hash("secret-1");
        User user = activeUser(hashed);

        assertThrows(BadCredentialsException.class,
            () -> service.login(new AuthLoginRequest("staff01", "wrong-pass", null, null)));

        verify(authLoginAuditService).recordFailedLogin(user.getId());
        assertEquals(hashed, user.getPassword());
    }

    @Test
    void loginRejectsTheStoredHashUsedAsPassword() {
        String hashed = passwordHasher.hash("secret-1");
        activeUser(hashed);

        assertThrows(BadCredentialsException.class,
            () -> service.login(new AuthLoginRequest("staff01", hashed, null, null)));
    }
}
