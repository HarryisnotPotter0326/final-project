package com.neo_morpheus.template_backend.common;

public enum ErrorCode {

    // ===== 成功 =====
    SUCCESS(0, 200, "SUCCESS"),

    // ===== 4xx Client Error =====
    INVALID_PARAMETER(400_001, 400, "INVALID_PARAMETER"),
    UNAUTHORIZED(401_001, 401, "UNAUTHORIZED"),
    FORBIDDEN(403_001, 403, "FORBIDDEN"),
    RESOURCE_NOT_FOUND(404_001, 404, "RESOURCE_NOT_FOUND"),
    CONFLICT(409_001, 409, "CONFLICT"),

    // ===== 5xx Server Error =====
    INTERNAL_ERROR(500_001, 500, "INTERNAL_SERVER_ERROR"),
    DATABASE_ERROR(500_002, 500, "DATABASE_ERROR"),
    EXTERNAL_SERVICE_ERROR(500_003, 500, "EXTERNAL_SERVICE_ERROR");

    private final int code; 
    private final int httpStatus;
    private final String message;

    ErrorCode(int code, int httpStatus, String message) {
        this.code = code;
        this.httpStatus = httpStatus;
        this.message = message;
    }

    public int code() {
        return code;
    }

    public int httpStatus() {
        return httpStatus;
    }

    public String message() {
        return message;
    }
}
