package com.neo_morpheus.template_backend.app.Auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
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
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.data.redis.core.ReactiveValueOperations;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import reactor.core.publisher.Mono;

/**
 * T-01 邊界值：BR-10 登入失敗 5 次後鎖定 15 分鐘，鎖定期間即使密碼正確也拒絕。
 *
 * <p>Redis 以記憶體中的 fake 取代（計數器與 TTL 存在 Map），只檢查狀態，不驗證呼叫次數。
 */
class AuthLoginLockoutTest {
    // 依任務書 BR-10：失敗上限 5 次、鎖定 15 分鐘
    private static final int LOGIN_FAIL_MAX = 5;
    private static final long LOCK_MINUTES = 15;
    private static final String ACCOUNT = "e2e-lockout";
    private static final String PASSWORD = "測試-correct-pass";

    private final Map<String, String> fakeRedis = new HashMap<>();
    private final Map<String, Duration> fakeTtl = new HashMap<>();
    private final PasswordHasher passwordHasher = new PasswordHasher(new BCryptPasswordEncoder(4));
    private AuthService service;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        UserRepository users = mock(UserRepository.class);
        ReactiveStringRedisTemplate redis = mock(ReactiveStringRedisTemplate.class);
        ReactiveValueOperations<String, String> ops = mock(ReactiveValueOperations.class);
        JwtUtils jwt = mock(JwtUtils.class);

        lenient().when(redis.opsForValue()).thenReturn(ops);
        lenient().when(ops.get(anyString())).thenAnswer(inv -> Mono.justOrEmpty(fakeRedis.get(inv.<String>getArgument(0))));
        lenient().when(ops.increment(anyString())).thenAnswer(inv -> {
            String key = inv.getArgument(0);
            long next = Long.parseLong(fakeRedis.getOrDefault(key, "0")) + 1;
            fakeRedis.put(key, Long.toString(next));
            return Mono.just(next);
        });
        lenient().when(redis.expire(anyString(), any(Duration.class))).thenAnswer(inv -> {
            fakeTtl.put(inv.getArgument(0), inv.getArgument(1));
            return Mono.just(true);
        });
        lenient().when(redis.delete(anyString())).thenAnswer(inv -> {
            String key = inv.<String>getArgument(0);
            fakeTtl.remove(key);
            return Mono.just(fakeRedis.remove(key) == null ? 0L : 1L);
        });
        lenient().when(jwt.generateAccessToken(any())).thenReturn("access-token");
        lenient().when(jwt.generateRefreshToken(any())).thenReturn("refresh-token");

        User user = new User();
        user.setId(UUID.randomUUID());
        user.setAccount(ACCOUNT);
        user.setName("測試-鎖定帳號");
        user.setPassword(passwordHasher.hash(PASSWORD));
        user.setStatus(UserStatus.active);
        when(users.findByAccount(ACCOUNT)).thenReturn(Optional.of(user));

        service = new AuthService(
            users, redis, jwt, mock(MailUtils.class),
            LOGIN_FAIL_MAX, LOCK_MINUTES, 6, 10, false, "APP", "", "",
            mock(AuthLoginAuditService.class), passwordHasher
        );
    }

    @ParameterizedTest(name = "BR10 先失敗 {0} 次後輸入正確密碼 → {1}")
    @CsvSource({
        // 失敗 4 次 < 上限 5：尚未鎖定，正確密碼可登入
        "4, 成功",
        // 失敗 5 次 = 上限 5：已鎖定，正確密碼也拒絕
        "5, 拒絕",
    })
    void BR10_correct_password_after_failures(int failures, String expected) {
        failTimes(failures);

        if (expected.equals("成功")) {
            AuthTokenPair tokens = service.login(login(PASSWORD));
            assertThat(tokens.accessToken()).isEqualTo("access-token");
            // 成功登入後計數清除
            assertThat(fakeRedis).doesNotContainKey(failKey());
        } else {
            assertThatThrownBy(() -> service.login(login(PASSWORD)))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessageContaining("次數過多");
        }
    }

    @Test
    void BR10_sixth_attempt_after_five_failures_is_rejected_and_counter_not_reset() {
        failTimes(5);

        assertThatThrownBy(() -> service.login(login("wrong-6")))
            .isInstanceOf(BadCredentialsException.class)
            .hasMessageContaining("次數過多");
        assertThatThrownBy(() -> service.login(login(PASSWORD)))
            .isInstanceOf(BadCredentialsException.class)
            .hasMessageContaining("次數過多");
        // 鎖定期間的嘗試不得清除計數
        assertThat(fakeRedis.get(failKey())).isEqualTo("5");
    }

    @Test
    void BR10_lock_window_is_15_minutes_from_first_failure() {
        failTimes(1);

        // 第一次失敗時設定 TTL＝15 分鐘
        assertThat(fakeTtl.get(failKey())).isEqualTo(Duration.ofMinutes(15));
    }

    @Test
    void BR10_lock_expires_after_ttl_then_correct_password_succeeds() {
        failTimes(5);
        // 模擬 Redis TTL 到期：key 被移除
        fakeRedis.remove(failKey());

        assertThat(service.login(login(PASSWORD)).accessToken()).isEqualTo("access-token");
    }

    @Test
    void BR10_lock_counter_is_case_insensitive_on_account() {
        failTimes(5);

        // 帳號大小寫不同仍視為同一把鎖（key 以小寫儲存）
        assertThatThrownBy(() -> service.login(new AuthLoginRequest(ACCOUNT.toUpperCase(), PASSWORD, null, null)))
            .isInstanceOf(BadCredentialsException.class)
            .hasMessageContaining("次數過多");
    }

    private void failTimes(int times) {
        for (int i = 0; i < times; i++) {
            assertThatThrownBy(() -> service.login(login("wrong-pass")))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessage("帳號或密碼錯誤。");
        }
    }

    private AuthLoginRequest login(String password) {
        return new AuthLoginRequest(ACCOUNT, password, null, null);
    }

    private String failKey() {
        return "auth:login-fail:" + ACCOUNT;
    }
}
