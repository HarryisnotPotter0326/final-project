package com.neo_morpheus.template_backend.app.Auth;

import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthLoginRequest;
import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthPasswordChangeRequest;
import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthCaptchaResponse;
import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthTokenPair;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import com.neo_morpheus.template_backend.app.User.UserRepository;
import com.neo_morpheus.template_backend.domain.UserStatus;
import com.neo_morpheus.template_backend.utils.MailUtils;
import com.neo_morpheus.template_backend.utils.JwtUtils;
import com.neo_morpheus.template_backend.utils.PasswordHasher;
import cn.hutool.captcha.ShearCaptcha;
import cn.hutool.captcha.generator.RandomGenerator;
import jakarta.transaction.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    public static final String REFRESH_TOKEN_COOKIE = "refresh_token";

    private final UserRepository userRepository;
    private final ReactiveStringRedisTemplate redis;
    private final JwtUtils jwtUtils;
    private final MailUtils mailUtils;
    private final int loginFailMax;
    private final Duration loginFailTtl;
    private final boolean captchaEnabled;
    private final int passwordResetCodeLength;
    private final Duration passwordResetTtl;
    private final String appName;
    private final String passwordResetUrl;
    private final String supportEmail;
    private final AuthLoginAuditService authLoginAuditService;
    private final PasswordHasher passwordHasher;

    public AuthService(
        UserRepository userRepository,
        ReactiveStringRedisTemplate redis,
        JwtUtils jwtUtils,
        MailUtils mailUtils,
        @Value("${app.auth.login-fail-max:5}") int loginFailMax,
        @Value("${app.auth.login-fail-ttl-minutes:15}") long loginFailTtlMinutes,
        @Value("${app.auth.password-reset-code-length:6}") int passwordResetCodeLength,
        @Value("${app.auth.password-reset-expire-minutes:10}") long passwordResetExpireMinutes,
        @Value("${app.auth.captcha-enabled:false}") boolean captchaEnabled,
        @Value("${spring.application.name:APP}") String appName,
        @Value("${app.auth.password-reset-url:}") String passwordResetUrl,
        @Value("${app.mail.support:}") String supportEmail,
        AuthLoginAuditService authLoginAuditService,
        PasswordHasher passwordHasher
    ) {
        this.userRepository = userRepository;
        this.redis = redis;
        this.jwtUtils = jwtUtils;
        this.mailUtils = mailUtils;
        this.loginFailMax = loginFailMax;
        this.loginFailTtl = Duration.ofMinutes(loginFailTtlMinutes);
        this.passwordResetCodeLength = passwordResetCodeLength;
        this.passwordResetTtl = Duration.ofMinutes(passwordResetExpireMinutes);
        this.appName = appName;
        this.passwordResetUrl = passwordResetUrl;
        this.captchaEnabled = captchaEnabled;
        this.supportEmail = supportEmail;
        this.authLoginAuditService = authLoginAuditService;
        this.passwordHasher = passwordHasher;
    }

    @Transactional
    public AuthTokenPair login(AuthLoginRequest request) {
        String account = request.account();
        String password = request.password();
        String captchaCode = request.captchaCode();
        String sessionId = request.sessionId();
        
        if (account == null || account.isBlank() || password == null || password.isBlank()) {
            throw new IllegalArgumentException("帳號與密碼為必填。");
        }
        if (isLoginLocked(account)) {
            throw new BadCredentialsException("登入失敗次數過多，請稍後再試。");
        }

        User user = userRepository.findByAccount(account)
            .orElseThrow(() -> {
                System.out.println("登入失敗：查無帳號 " + account);
                return new BadCredentialsException("帳號或密碼錯誤。");
            });

        if (user.getStatus() != UserStatus.active) {
            incrementLoginFailAndRecordFailedTime(user);
            System.out.println("登入失敗：帳號未啟用 " + account);
            throw new BadCredentialsException("帳號或密碼錯誤。");
        }

        if (!passwordHasher.matches(password, user.getPassword())) {
            incrementLoginFailAndRecordFailedTime(user);
            System.out.println("登入失敗：帳號 " + account + " 密碼錯誤。");
            throw new BadCredentialsException("帳號或密碼錯誤。");
        }

        if (captchaEnabled) {
            if (captchaCode == null || captchaCode.isBlank()) {
                incrementLoginFailAndRecordFailedTime(user);
                throw new BadCredentialsException("驗證碼為必填。");
            }
            if (sessionId == null || sessionId.isBlank()) {
                incrementLoginFailAndRecordFailedTime(user);
                throw new BadCredentialsException("驗證碼工作階段為必填。");
            }
            String expectedCaptcha = redis.opsForValue()
                .get(captchaKey(sessionId))
                .block();
            if (expectedCaptcha == null || !expectedCaptcha.equalsIgnoreCase(captchaCode)) {
                incrementLoginFailAndRecordFailedTime(user);

                throw new BadCredentialsException("驗證碼錯誤。");
            }
            redis.delete(captchaKey(sessionId)).block();
        }

        resetLoginFail(account);
        if (!passwordHasher.isHashed(user.getPassword())) {
            // 舊資料仍為明碼：登入成功時改存雜湊
            user.setPassword(passwordHasher.hash(password));
        }
        user.setLastLoginAt(LocalDateTime.now());

        String accessToken = jwtUtils.generateAccessToken(user.getId());
        String refreshToken = jwtUtils.generateRefreshToken(user.getId());

        return new AuthTokenPair(user.getId(), user.getName(), accessToken, refreshToken);
    }

    public AuthTokenPair refresh(String refreshToken) {
        UUID userId = jwtUtils.validateRefreshToken(refreshToken);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new BadCredentialsException("Refresh token 無效。"));
        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);
        String newAccessToken = jwtUtils.generateAccessToken(userId);
        jwtUtils.deleteRefreshToken(refreshToken);
        String newRefreshToken = jwtUtils.generateRefreshToken(userId);
        return new AuthTokenPair(userId, user.getName(), newAccessToken, newRefreshToken);
    }

    public void logout(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return;
        }
        jwtUtils.deleteRefreshToken(refreshToken);
    }

    public Duration getRefreshTokenTtl(String refreshToken) {
        return jwtUtils.getRefreshTokenTtl(refreshToken);
    }

    public AuthCaptchaResponse createCaptcha() {
        if (!captchaEnabled) {
            throw new IllegalStateException("驗證碼功能未啟用。");
        }

        ShearCaptcha captcha = new ShearCaptcha(250, 100, new RandomGenerator("0123456789", 6), 4);
        String captchaCode = captcha.getCode();
        String sessionId = UUID.randomUUID().toString();

        redis.opsForValue()
            .set(captchaKey(sessionId), captchaCode, Duration.ofMinutes(5))
            .block();
        
        String imageBase64 = "data:image/png;base64," + captcha.getImageBase64();
        return new AuthCaptchaResponse(sessionId, imageBase64);
    }

    public void sendPasswordForgotCode(String mail) {
        if (mail == null || mail.isBlank()) {
            throw new IllegalArgumentException("電子郵件為必填。");
        }
        String normalizedEmail = mail.trim();
        User user = userRepository.findByEmail(normalizedEmail)
            .orElseThrow(() -> new BadCredentialsException("查無此電子郵件。"));

        String code = generateNumericCode(passwordResetCodeLength);
        redis.opsForValue()
            .set(passwordResetKey(code), user.getId().toString(), passwordResetTtl)
            .block();

        int expireMinutes = (int) passwordResetTtl.toMinutes();
        int year = Year.now().getValue();

        mailUtils.sendPasswordForgotEmail(
            user.getEmail(),
            appName + " 密碼重設驗證碼",
            appName,
            code,
            expireMinutes,
            passwordResetUrl,
            supportEmail,
            year
        );
    }

    public void changePassword(AuthPasswordChangeRequest request) {
        String code = request.code();
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("驗證碼為必填。");
        }
        String userIdStr = redis.opsForValue()
            .get(passwordResetKey(code))
            .block();
        if (userIdStr == null || userIdStr.isBlank()) {
            throw new BadCredentialsException("驗證碼無效或已過期。");
        }

        UUID userId = UUID.fromString(userIdStr);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new BadCredentialsException("驗證碼無效或已過期。"));

        user.setPassword(passwordHasher.hash(request.password()));
        userRepository.save(user);
        redis.delete(passwordResetKey(code)).block();
    }

    private String captchaKey(String sessionId) {
        return "captcha:" + sessionId.toLowerCase();
    }

    private String loginFailKey(String account) {
        return "auth:login-fail:" + account.toLowerCase();
    }

    private boolean isLoginLocked(String account) {
        String countStr = redis.opsForValue()
            .get(loginFailKey(account))
            .block();
        if (countStr == null || countStr.isBlank()) {
            return false;
        }
        try {
            return Long.parseLong(countStr) >= loginFailMax;
        } catch (NumberFormatException ignore) {
            return false;
        }
    }

    private void incrementLoginFailAndRecordFailedTime(User user) {
        String account = user.getAccount();

        Long count = redis.opsForValue()
            .increment(loginFailKey(account))
            .block();
        if (count != null && count == 1L) {
            redis.expire(loginFailKey(account), loginFailTtl).block();
        }

        authLoginAuditService.recordFailedLogin(user.getId());
    }

    private void resetLoginFail(String account) {
        redis.delete(loginFailKey(account)).block();
    }

    private String passwordResetKey(String code) {
        return "auth:password-reset:" + code;
    }

    private String generateNumericCode(int length) {
        int safeLength = Math.max(4, Math.min(length, 10));
        StringBuilder sb = new StringBuilder(safeLength);
        ThreadLocalRandom random = ThreadLocalRandom.current();
        for (int i = 0; i < safeLength; i++) {
            sb.append(random.nextInt(0, 10));
        }
        return sb.toString();
    }
}
