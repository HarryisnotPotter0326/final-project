package com.neo_morpheus.template_backend.app.OperationLog;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neo_morpheus.template_backend.app.OperationLog.Domain.OperationLog;
import com.neo_morpheus.template_backend.app.OperationLog.OperationLogService.ActorSnapshot;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingRequestWrapper;

@Component
public class OperationLogFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(OperationLogFilter.class);
    private static final int MAX_TRACE_ID_LENGTH = 64;
    private static final Set<String> SENSITIVE_FIELD_NAMES = Set.of(
        "authorization",
        "cookie",
        "password",
        "passwordhash",
        "password_hash",
        "token",
        "accesstoken",
        "access_token",
        "refreshtoken",
        "refresh_token",
        "captcha"
    );
    private static final String MASKED = "***MASKED***";

    private final OperationLogService operationLogService;
    private final ObjectMapper objectMapper;
    private final boolean trustForwardHeaders;
    private final int maxRequestBodyBytes;

    public OperationLogFilter(
        OperationLogService operationLogService,
        ObjectMapper objectMapper,
        @Value("${app.trust-forward-headers:false}") boolean trustForwardHeaders,
        @Value("${app.operation-log.max-request-body-bytes:65536}") int maxRequestBodyBytes
    ) {
        this.operationLogService = operationLogService;
        this.objectMapper = objectMapper;
        this.trustForwardHeaders = trustForwardHeaders;
        this.maxRequestBodyBytes = maxRequestBodyBytes;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        if (shouldSkip(request.getRequestURI())) {
            filterChain.doFilter(request, response);
            return;
        }

        long startedAt = System.currentTimeMillis();
        ContentCachingRequestWrapper wrappedRequest = new ContentCachingRequestWrapper(request, maxRequestBodyBytes + 1);

        try {
            filterChain.doFilter(wrappedRequest, response);
        } finally {
            try {
                writeOperationLog(wrappedRequest, response, startedAt);
            } catch (Throwable ex) {
                log.warn("Failed to write operation log for {} {}", request.getMethod(), request.getRequestURI(), ex);
            }
        }
    }

    private void writeOperationLog(ContentCachingRequestWrapper request, HttpServletResponse response, long startedAt) {
        UUID userId = SecurityContextUtil.getUserId();
        UUID roleId = SecurityContextUtil.getRoleId();
        ActorSnapshot actor = operationLogService.resolveActorSnapshot(userId, roleId);
        RequestBodySnapshot bodySnapshot = resolveRequestBody(request);
        String path = limit(request.getRequestURI(), 500);
        String module = resolveModule(path);
        UUID targetId = resolveTargetId(path, bodySnapshot.body());
        UUID targetDeptId = resolveUuidField(bodySnapshot.body(), "deptId");

        OperationLog operationLog = new OperationLog();
        operationLog.setId(UUID.randomUUID());
        operationLog.setTraceId(limit(resolveTraceId(request, response), MAX_TRACE_ID_LENGTH));
        operationLog.setOccurredAt(LocalDateTime.now());
        operationLog.setActorUserId(actor.userId());
        operationLog.setActorUserName(actor.userName());
        operationLog.setActorAccount(actor.account());
        operationLog.setActorRoleId(actor.roleId());
        operationLog.setActorRoleName(actor.roleName());
        operationLog.setActorDeptIds(actor.deptIds());
        operationLog.setActorDeptSnapshot(actor.deptSnapshot());
        operationLog.setTargetDeptId(targetDeptId);
        operationLog.setHttpMethod(request.getMethod());
        operationLog.setPath(path);
        operationLog.setQueryString(request.getQueryString());
        operationLog.setAction(resolveAction(request.getMethod(), path));
        operationLog.setModule(module);
        operationLog.setTargetType(module);
        operationLog.setTargetId(targetId);
        operationLog.setRequestHeaders(resolveHeaders(request));
        operationLog.setRequestBody(bodySnapshot.body());
        operationLog.setBodyOmittedReason(bodySnapshot.omittedReason());
        operationLog.setStatusCode(response.getStatus());
        operationLog.setSuccess(response.getStatus() < 400);
        operationLog.setErrorCode(operationLog.getSuccess() ? null : MDC.get("errorCode"));
        operationLog.setErrorMessage(null);
        operationLog.setClientIp(resolveClientIp(request));
        operationLog.setUserAgent(request.getHeader("User-Agent"));
        operationLog.setLatencyMs((int) Math.min(Integer.MAX_VALUE, System.currentTimeMillis() - startedAt));

        operationLogService.save(operationLog);
    }

    private Map<String, Object> resolveHeaders(HttpServletRequest request) {
        Map<String, Object> headers = new LinkedHashMap<>();
        Enumeration<String> names = request.getHeaderNames();
        while (names != null && names.hasMoreElements()) {
            String name = names.nextElement();
            headers.put(name, isSensitiveName(name) ? MASKED : request.getHeader(name));
        }
        return headers;
    }

    private RequestBodySnapshot resolveRequestBody(ContentCachingRequestWrapper request) {
        String contentType = request.getContentType();
        if (contentType != null && contentType.toLowerCase(Locale.ROOT).startsWith(MediaType.MULTIPART_FORM_DATA_VALUE)) {
            return new RequestBodySnapshot(null, "multipart");
        }

        byte[] bytes = request.getContentAsByteArray();
        if (bytes.length == 0) {
            return new RequestBodySnapshot(null, null);
        }
        if (bytes.length > maxRequestBodyBytes) {
            return new RequestBodySnapshot(null, "too_large");
        }

        Charset charset = request.getCharacterEncoding() == null
            ? StandardCharsets.UTF_8
            : Charset.forName(request.getCharacterEncoding());
        String rawBody = new String(bytes, charset);
        if (rawBody.isBlank()) {
            return new RequestBodySnapshot(null, null);
        }

        try {
            Object parsed = objectMapper.readValue(rawBody, Object.class);
            return new RequestBodySnapshot(sanitizeValue(parsed), null);
        } catch (JsonProcessingException ex) {
            return new RequestBodySnapshot(Map.of("raw", maskRawBody(rawBody)), "non_json");
        }
    }

    private String maskRawBody(String rawBody) {
        return rawBody
            .replaceAll("(?i)(password|password_hash|passwordHash|token|access_token|accessToken|refresh_token|refreshToken|captcha)=([^&\\s]+)", "$1=" + MASKED)
            .replaceAll("(?i)(authorization|cookie):\\s*([^\\r\\n]+)", "$1: " + MASKED);
    }

    @SuppressWarnings("unchecked")
    private Object sanitizeValue(Object value) {
        if (value instanceof Map<?, ?> map) {
            Map<String, Object> sanitized = new LinkedHashMap<>();
            map.forEach((key, mapValue) -> {
                String keyString = String.valueOf(key);
                sanitized.put(keyString, isSensitiveName(keyString) ? MASKED : sanitizeValue(mapValue));
            });
            return sanitized;
        }
        if (value instanceof List<?> list) {
            return list.stream().map(this::sanitizeValue).toList();
        }
        return value;
    }

    private String resolveAction(String method, String path) {
        String normalizedPath = path == null ? "" : path.toLowerCase(Locale.ROOT);
        if (normalizedPath.contains("/auth/login")) {
            return "LOGIN";
        }
        if (normalizedPath.contains("/auth/logout")) {
            return "LOGOUT";
        }
        return switch (method.toUpperCase(Locale.ROOT)) {
            case "GET" -> "READ";
            case "POST" -> "CREATE";
            case "PUT", "PATCH" -> "UPDATE";
            case "DELETE" -> "DELETE";
            default -> "OTHER";
        };
    }

    private String resolveModule(String path) {
        if (path == null || !path.startsWith("/api/")) {
            return null;
        }
        String remainder = path.substring("/api/".length());
        int slashIndex = remainder.indexOf('/');
        String module = slashIndex >= 0 ? remainder.substring(0, slashIndex) : remainder;
        return module.isBlank() ? null : limit(module, 100);
    }

    private UUID resolveTargetId(String path, Object requestBody) {
        UUID pathId = findLastUuidInPath(path);
        if (pathId != null) {
            return pathId;
        }
        UUID bodyId = resolveUuidField(requestBody, "id");
        if (bodyId != null) {
            return bodyId;
        }
        return resolveUuidField(requestBody, "targetId");
    }

    private UUID findLastUuidInPath(String path) {
        if (path == null || path.isBlank()) {
            return null;
        }
        String[] segments = path.split("/");
        for (int i = segments.length - 1; i >= 0; i--) {
            try {
                return UUID.fromString(segments[i]);
            } catch (IllegalArgumentException ignored) {
                // Continue scanning earlier path segments.
            }
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private UUID resolveUuidField(Object value, String fieldName) {
        if (value instanceof Map<?, ?> map) {
            Object direct = map.get(fieldName);
            UUID directUuid = parseUuid(direct);
            if (directUuid != null) {
                return directUuid;
            }
            for (Object child : map.values()) {
                UUID nested = resolveUuidField(child, fieldName);
                if (nested != null) {
                    return nested;
                }
            }
        }
        if (value instanceof List<?> list) {
            for (Object item : list) {
                UUID nested = resolveUuidField(item, fieldName);
                if (nested != null) {
                    return nested;
                }
            }
        }
        return null;
    }

    private UUID parseUuid(Object value) {
        if (value instanceof UUID uuid) {
            return uuid;
        }
        if (value instanceof String string) {
            try {
                return UUID.fromString(string);
            } catch (IllegalArgumentException ignored) {
                return null;
            }
        }
        return null;
    }

    private String resolveTraceId(HttpServletRequest request, HttpServletResponse response) {
        String traceId = MDC.get("traceId");
        if (traceId == null || traceId.isBlank()) {
            traceId = request.getHeader("X-Request-Id");
        }
        if (traceId == null || traceId.isBlank()) {
            traceId = response.getHeader("X-Request-Id");
        }
        return traceId == null || traceId.isBlank() ? UUID.randomUUID().toString() : traceId;
    }

    private String resolveClientIp(HttpServletRequest request) {
        if (trustForwardHeaders) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                int commaIndex = forwarded.indexOf(',');
                return commaIndex >= 0 ? forwarded.substring(0, commaIndex).trim() : forwarded.trim();
            }
            String realIp = request.getHeader("X-Real-IP");
            if (realIp != null && !realIp.isBlank()) {
                return realIp.trim();
            }
        }
        return request.getRemoteAddr();
    }

    private boolean shouldSkip(String path) {
        return path == null
            || path.startsWith("/actuator")
            || path.startsWith("/swagger-ui")
            || path.startsWith("/v3/api-docs")
            || path.startsWith("/favicon")
            || !path.startsWith("/api/");
    }

    private boolean isSensitiveName(String name) {
        if (name == null) {
            return false;
        }
        String normalized = name.toLowerCase(Locale.ROOT).replace("-", "").replace("_", "");
        return SENSITIVE_FIELD_NAMES.contains(name.toLowerCase(Locale.ROOT))
            || SENSITIVE_FIELD_NAMES.contains(normalized)
            || normalized.contains("password")
            || normalized.contains("token")
            || normalized.contains("authorization")
            || normalized.contains("cookie")
            || normalized.contains("captcha");
    }

    private String limit(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }

    private record RequestBodySnapshot(Object body, String omittedReason) {
    }
}
