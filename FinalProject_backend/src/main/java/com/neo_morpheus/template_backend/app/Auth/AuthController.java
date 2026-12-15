package com.neo_morpheus.template_backend.app.Auth;

import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthLoginRequest;
import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthPasswordChangeRequest;
import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthCaptchaResponse;
import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthTokenPair;
import com.neo_morpheus.template_backend.app.Auth.Domain.Dto.AuthTokenResponse;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.BusinessException;
import com.neo_morpheus.template_backend.common.ErrorCode;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;


@Tag(name = "Auth", description = "Authentication APIs")
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @Operation(summary = "Login", description = "Login with account and password")
    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<AuthTokenResponse>> login(@Valid @RequestBody AuthLoginRequest request) {
        AuthTokenPair tokens = authService.login(request);
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, buildRefreshCookie(tokens.refreshToken(), authService.getRefreshTokenTtl(tokens.refreshToken())).toString())
            .body(ApiResponse.success(new AuthTokenResponse(tokens.userId(), tokens.name(), tokens.accessToken())));
    }

    @Operation(summary = "Captcha", description = "Get captcha image for login")
    @GetMapping(value = "/captcha", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<AuthCaptchaResponse>> captcha() {
        return ResponseEntity.ok(ApiResponse.success(authService.createCaptcha()));
    }

    @Operation(summary = "Password Forgot Code", description = "Send password reset code to email")
    @GetMapping(value = "/password/change/code", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> sendPasswordForgotCode(@RequestParam String mail) {
        authService.sendPasswordForgotCode(mail);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @Operation(summary = "Password Change", description = "Change password by reset code")
    @PostMapping(value = "/password/change", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> changePassword(@Valid @RequestBody AuthPasswordChangeRequest request) {
        authService.changePassword(request);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @Operation(summary = "Refresh", description = "Refresh access token using refresh token cookie")
    @PostMapping(value = "/refresh", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<AuthTokenResponse>> refresh(HttpServletRequest request) {
        String refreshToken = readRefreshToken(request)
            .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED, "Refresh token not found."));
        AuthTokenPair tokens = authService.refresh(refreshToken);
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, buildRefreshCookie(tokens.refreshToken(), authService.getRefreshTokenTtl(tokens.refreshToken())).toString())
            .body(ApiResponse.success(new AuthTokenResponse(tokens.userId(), tokens.name(), tokens.accessToken())));
    }

    @Operation(summary = "Logout", description = "Logout and revoke refresh token")
    @PostMapping(value = "/logout", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> logout(HttpServletRequest request) {
        readRefreshToken(request).ifPresent(authService::logout);
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, clearRefreshCookie().toString())
            .body(ApiResponse.success(null));
    }

    private Optional<String> readRefreshToken(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null || cookies.length == 0) {
            return Optional.empty();
        }
        return Arrays.stream(cookies)
            .filter(cookie -> AuthService.REFRESH_TOKEN_COOKIE.equals(cookie.getName()))
            .map(Cookie::getValue)
            .findFirst();
    }

    private ResponseCookie buildRefreshCookie(String refreshToken, Duration ttl) {
        return ResponseCookie.from(AuthService.REFRESH_TOKEN_COOKIE, refreshToken)
            .httpOnly(true)
            .secure(false)
            .path("/")
            .sameSite("Strict")
            .maxAge(ttl)
            .build();
    }

    private ResponseCookie clearRefreshCookie() {
        return ResponseCookie.from(AuthService.REFRESH_TOKEN_COOKIE, "")
            .httpOnly(true)
            .secure(false)
            .path("/")
            .sameSite("Strict")
            .maxAge(Duration.ZERO)
            .build();
    }
}
