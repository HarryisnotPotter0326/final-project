package com.neo_morpheus.template_backend.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.stream.Collectors;

@RestControllerAdvice(basePackages = "com.neo_morpheus.template_backend")
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse<Void>> handleBusiness(
            BusinessException ex,
            HttpServletRequest req
    ) {
        ErrorCode code = ex.getErrorCode();
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(code.code()));

        log.warn("[BusinessException] path={}, code={}, msg={}",
                req.getRequestURI(), code.code(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(HttpStatus.valueOf(code.httpStatus()))
                .body(ApiResponse.error(code, resolveMessage(ex.getMessage(), code)));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleValidation(
            MethodArgumentNotValidException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.INVALID_PARAMETER.code()));

        String detail = ex.getBindingResult().getFieldErrors().stream()
                .map(fe -> fe.getField() + ": " + fe.getDefaultMessage())
                .collect(Collectors.joining(", "));

        log.warn("[ValidationError] path={}, detail={}", req.getRequestURI(), detail);

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(400)
                .body(ApiResponse.error(ErrorCode.INVALID_PARAMETER, resolveMessage(detail, ErrorCode.INVALID_PARAMETER)));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiResponse<Void>> handleConstraintViolation(
            ConstraintViolationException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.INVALID_PARAMETER.code()));

        log.warn("[ConstraintViolation] path={}, msg={}", req.getRequestURI(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(400)
                .body(ApiResponse.error(ErrorCode.INVALID_PARAMETER, resolveMessage(ex.getMessage(), ErrorCode.INVALID_PARAMETER)));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiResponse<Void>> handleIllegalArgument(
            IllegalArgumentException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.INVALID_PARAMETER.code()));

        log.warn("[IllegalArgument] path={}, msg={}", req.getRequestURI(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(400)
                .body(ApiResponse.error(ErrorCode.INVALID_PARAMETER, resolveMessage(ex.getMessage(), ErrorCode.INVALID_PARAMETER)));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Void>> handleJsonParse(
            HttpMessageNotReadableException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.INVALID_PARAMETER.code()));

        log.warn("[JsonParseError] path={}, msg={}", req.getRequestURI(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(400)
                .body(ApiResponse.error(ErrorCode.INVALID_PARAMETER, resolveMessage(ex.getMessage(), ErrorCode.INVALID_PARAMETER)));
    }

    /**
     * 缺少必要之查詢參數、或參數型別錯誤（例如時間格式不對）：屬於用戶端輸入錯誤，回 400，
     * 不落到 {@link #handleUnknown} 而回 500（DEF-04）。訊息只說明參數名稱，不回傳轉換例外之原文。
     */
    @ExceptionHandler({
        org.springframework.web.bind.MissingServletRequestParameterException.class,
        org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class
    })
    public ResponseEntity<ApiResponse<Void>> handleInvalidRequestParameter(
            Exception ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.INVALID_PARAMETER.code()));

        String detail;
        if (ex instanceof org.springframework.web.bind.MissingServletRequestParameterException missing) {
            detail = "缺少必要參數：" + missing.getParameterName();
        } else {
            detail = "參數格式錯誤：" + ((org.springframework.web.method.annotation.MethodArgumentTypeMismatchException) ex).getName();
        }
        log.warn("[InvalidRequestParameter] path={}, msg={}", req.getRequestURI(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(400)
                .body(ApiResponse.error(ErrorCode.INVALID_PARAMETER, resolveMessage(detail, ErrorCode.INVALID_PARAMETER)));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAccessDenied(
            AccessDeniedException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.FORBIDDEN.code()));

        log.warn("[AccessDenied] path={}", req.getRequestURI());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(403)
                .body(ApiResponse.error(ErrorCode.FORBIDDEN, resolveMessage(ex.getMessage(), ErrorCode.FORBIDDEN)));
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ApiResponse<Void>> handleBadCredentials(
            BadCredentialsException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.UNAUTHORIZED.code()));

        log.warn("[BadCredentials] path={}, msg={}", req.getRequestURI(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(HttpStatus.UNAUTHORIZED)
                .body(ApiResponse.error(ErrorCode.UNAUTHORIZED, resolveMessage(ex.getMessage(), ErrorCode.UNAUTHORIZED)));
    }

    @ExceptionHandler(SecurityException.class)
    public ResponseEntity<ApiResponse<Void>> handleSecurityException(
            SecurityException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        ErrorCode code = ex.getMessage() != null && ex.getMessage().toLowerCase().contains("not authenticated")
                ? ErrorCode.UNAUTHORIZED
                : ErrorCode.FORBIDDEN;

        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(code.code()));

        log.warn("[SecurityException] path={}, msg={}", req.getRequestURI(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(code.httpStatus())
                .body(ApiResponse.error(code, resolveMessage(ex.getMessage(), code)));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiResponse<Void>> handleMethodNotAllowed(
            HttpRequestMethodNotSupportedException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.INVALID_PARAMETER.code()));

        log.warn("[MethodNotAllowed] path={}, method={}", req.getRequestURI(), ex.getMethod());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(405)
                .body(ApiResponse.error(ErrorCode.INVALID_PARAMETER, resolveMessage(ex.getMessage(), ErrorCode.INVALID_PARAMETER)));
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNotFound(
            NoHandlerFoundException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.RESOURCE_NOT_FOUND.code()));

        log.warn("[NotFound] path={}", req.getRequestURI());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(404)
                .body(ApiResponse.error(ErrorCode.RESOURCE_NOT_FOUND, resolveMessage(ex.getMessage(), ErrorCode.RESOURCE_NOT_FOUND)));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNoResourceFound(
            NoResourceFoundException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.RESOURCE_NOT_FOUND.code()));

        log.warn("[NoResourceFound] path={}", req.getRequestURI());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(404)
                .body(ApiResponse.error(ErrorCode.RESOURCE_NOT_FOUND, resolveMessage(ex.getMessage(), ErrorCode.RESOURCE_NOT_FOUND)));
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleEntityNotFound(
            EntityNotFoundException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.RESOURCE_NOT_FOUND.code()));

        log.warn("[EntityNotFound] path={}, msg={}", req.getRequestURI(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(404)
                .body(ApiResponse.error(ErrorCode.RESOURCE_NOT_FOUND, resolveMessage(ex.getMessage(), ErrorCode.RESOURCE_NOT_FOUND)));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiResponse<Void>> handleDataIntegrityViolation(
            DataIntegrityViolationException ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.DATABASE_ERROR.code()));

        log.warn("[DataIntegrityViolation] path={}, msg={}", req.getRequestURI(), ex.getMessage());

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(500)
                .body(ApiResponse.error(ErrorCode.DATABASE_ERROR, resolveMessage(ex.getMessage(), ErrorCode.DATABASE_ERROR)));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleUnknown(
            Exception ex,
            HttpServletRequest req
    ) {
        String prevEvent = MDC.get("event");
        MDC.put("event", "EXCEPTION");
        MDC.put("errorCode", String.valueOf(ErrorCode.INTERNAL_ERROR.code()));

        log.error("[UnhandledException] path={}", req.getRequestURI(), ex);

        restoreEvent(prevEvent);

        return ResponseEntity
                .status(500)
                .body(ApiResponse.error(ErrorCode.INTERNAL_ERROR, resolveMessage(ex.getMessage(), ErrorCode.INTERNAL_ERROR)));
    }

    private void restoreEvent(String prevEvent) {
        if (prevEvent != null) {
            MDC.put("event", prevEvent);
        } else {
            MDC.remove("event");
        }
    }

    private String resolveMessage(String message, ErrorCode code) {
        if (message == null || message.isBlank()) {
            return code.message();
        }
        return message;
    }
}
