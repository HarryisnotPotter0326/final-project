package com.neo_morpheus.template_backend.common;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Component
public class RequestLoggingFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(RequestLoggingFilter.class);
    private static final int MAX_TRACE_ID_LENGTH = 64;

    private final boolean trustForwardHeaders;

    public RequestLoggingFilter(@Value("${app.trust-forward-headers:false}") boolean trustForwardHeaders) {
        this.trustForwardHeaders = trustForwardHeaders;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String path = request.getRequestURI();
        if (shouldSkip(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        long start = System.currentTimeMillis();
        String traceId = sanitizeTraceId(resolveTraceId(request));

        MDC.put("traceId", traceId);
        MDC.put("path", path);
        MDC.put("method", request.getMethod());
        MDC.put("clientIp", resolveClientIp(request));
        MDC.put("event", "HTTP_REQUEST_IN");

        response.setHeader("X-Request-Id", traceId);

        try {
            filterChain.doFilter(request, response);
        } finally {
            int status = response.getStatus();
            MDC.put("status", String.valueOf(status));
            MDC.put("latencyMs", String.valueOf(System.currentTimeMillis() - start));
            MDC.put("event", "HTTP_REQUEST_OUT");

            String userId = resolveUserId();
            if (userId != null) {
                MDC.put("userId", userId);
            }

            if (status >= 500) {
                log.error("HTTP_REQUEST_OUT");
            } else if (status >= 400) {
                log.warn("HTTP_REQUEST_OUT");
            } else {
                log.info("HTTP_REQUEST_OUT");
            }
            MDC.clear();
        }
    }

    private String resolveTraceId(HttpServletRequest request) {
        String traceId = request.getHeader("X-Request-Id");
        if (traceId == null || traceId.isBlank()) {
            traceId = request.getHeader("X-Correlation-Id");
        }
        if (traceId == null || traceId.isBlank()) {
            traceId = UUID.randomUUID().toString();
        }
        return traceId;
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

    private String resolveUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            return null;
        }
        String name = auth.getName();
        if (name == null || name.isBlank() || "anonymousUser".equals(name)) {
            return null;
        }
        return name;
    }

    private boolean shouldSkip(String path) {
        return path != null && path.startsWith("/actuator");
    }

    private String sanitizeTraceId(String traceId) {
        if (traceId == null || traceId.isBlank()) {
            return traceId;
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < traceId.length() && sb.length() < MAX_TRACE_ID_LENGTH; i++) {
            char c = traceId.charAt(i);
            if (isAllowedTraceIdChar(c)) {
                sb.append(c);
            }
        }
        return sb.length() == 0 ? UUID.randomUUID().toString() : sb.toString();
    }

    private boolean isAllowedTraceIdChar(char c) {
        return (c >= 'a' && c <= 'z')
                || (c >= 'A' && c <= 'Z')
                || (c >= '0' && c <= '9')
                || c == '-' || c == '_' || c == '.';
    }
}
