package com.neo_morpheus.template_backend.utils;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

import javax.crypto.SecretKey;

import com.neo_morpheus.template_backend.app.User.UserService;
import com.neo_morpheus.template_backend.common.BusinessException;
import com.neo_morpheus.template_backend.common.ErrorCode;
import com.neo_morpheus.template_backend.domain.TokenInfo;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.stereotype.Component;

@Component
public class JwtUtils {
    private final SecretKey secretKey;
    private final long accessTokenExpiration;
    private final long refreshTokenExpiration;
    private final UserService userService;
    private final ReactiveStringRedisTemplate redis;
    private static final String REFRESH_KEY_PREFIX = "auth:refresh:";

    public JwtUtils(
        UserService userService,
        ReactiveStringRedisTemplate redis,
        @Value("${app.jwt.secret}") String secret,
        @Value("${app.jwt.access-expiration-ms:900000}") long accessTokenExpiration,
        @Value("${app.jwt.refresh-expiration-ms:604800000}") long refreshTokenExpiration
    ) {
        this.userService = userService;
        this.redis = redis;
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessTokenExpiration = accessTokenExpiration;
        this.refreshTokenExpiration = refreshTokenExpiration;
    }
    
    // [Generate]
    public String generateAccessToken(UUID userId) {
        TokenInfo tokenInfo = buildTokenInfoForUserId(userId, accessTokenExpiration);
        return createToken(tokenInfo.getClaims(), tokenInfo.getSubject(), tokenInfo.getExpiration());
    }

    public String generateRefreshToken(UUID userId) {
        TokenInfo tokenInfo = buildTokenInfoForUserId(userId, refreshTokenExpiration);
        String refreshToken = createToken(new HashMap<>(), tokenInfo.getSubject(), tokenInfo.getExpiration());
        storeRefreshToken(userId, refreshToken);
        return refreshToken;
    }

    /**
     * @param expiresAt 到期時刻（epoch 毫秒），已含現在時間，不可再加一次現在時間（DEF-03）
     */
    private String createToken(Map<String, Object> claims, String subject, long expiresAt) {
        long now = System.currentTimeMillis();
        return Jwts.builder()
            .claims(claims)
            // 每個 Token 都有唯一識別，同一秒內簽發之 Token 才不會相同（DEF-05）
            .id(UUID.randomUUID().toString())
            .subject(subject)
            .issuedAt(new Date(now))
            .expiration(new Date(expiresAt))
            .signWith(secretKey)
            .compact();
    }

    private TokenInfo buildTokenInfoForUserId(UUID userId, long tokenExpiration) {
        String subject = userId.toString();
        long expiration = System.currentTimeMillis() + tokenExpiration;

        UUID roleId = userService.getCurrentRoleId(userId);
        Map<String, Object> claims = Map.of(
            "role", roleId
        );

        TokenInfo tokenInfo = new TokenInfo();
        tokenInfo.setSubject(subject);
        tokenInfo.setExpiration(expiration);
        tokenInfo.setClaims(claims);
        return tokenInfo;
    }

    // [Parse]
    public String extractUsername(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    public Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    // [Validate]
    public boolean isTokenExpired(String token) {
        try {
            return extractExpiration(token).before(new Date());
        } catch (Exception e) {
            return true;
        }
    }

    // [Refresh token storage]
    public void storeRefreshToken(UUID userId, String refreshToken) {
        Duration ttl = getRefreshTokenTtl(refreshToken);
        redis.opsForValue()
            .set(refreshKey(refreshToken), userId.toString(), ttl)
            .block();
    }

    public UUID validateRefreshToken(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank() || isTokenExpired(refreshToken)) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "Refresh token invalid or expired.");
        }
        String userIdStr = extractUsername(refreshToken);
        String cachedUserId = redis.opsForValue()
            .get(refreshKey(refreshToken))
            .block();
        if (cachedUserId == null || !cachedUserId.equals(userIdStr)) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "Refresh token not found.");
        }
        return UUID.fromString(userIdStr);
    }

    public void deleteRefreshToken(String refreshToken) {
        redis.delete(refreshKey(refreshToken)).block();
    }

    public Duration getRefreshTokenTtl(String refreshToken) {
        long expiresAt = extractExpiration(refreshToken).getTime();
        long ttlMillis = expiresAt - System.currentTimeMillis();
        if (ttlMillis <= 0) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "Refresh token expired.");
        }
        return Duration.ofMillis(ttlMillis);
    }

    private String refreshKey(String refreshToken) {
        return REFRESH_KEY_PREFIX + refreshToken;
    }
}
