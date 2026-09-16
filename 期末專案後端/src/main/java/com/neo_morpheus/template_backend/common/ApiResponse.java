package com.neo_morpheus.template_backend.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
@Schema(description = "統一 API 回應格式")
public record ApiResponse<T>(
    @Schema(description = "錯誤代碼，成功時為 null", example = "1001", nullable = true)
    Integer code,
    @Schema(description = "請求是否成功", example = "true")
    boolean status,
    @Schema(description = "回應訊息", example = "SUCCESS")
    String message,
    @Schema(description = "回應資料，失敗時為 null", nullable = true)
    T data,
    @Schema(description = "回應時間戳（Unix epoch 毫秒）", example = "1739433600000")
    long timestamp
) {
    public static <T> ApiResponse<T> success(T data) {
        return new ApiResponse<>(null, true,
            ErrorCode.SUCCESS.message(), data,
            Instant.now().toEpochMilli());
    }

    public static <T> ApiResponse<T> error(ErrorCode errorCode) {
        return new ApiResponse<>(errorCode.code(), false, errorCode.message(), null,
            Instant.now().toEpochMilli());
    }

    public static <T> ApiResponse<T> error(ErrorCode errorCode, String message) {
        return new ApiResponse<>(errorCode.code(), false, message, null,
            Instant.now().toEpochMilli());
    }

    public static <T> ApiResponse<T> error(int code, String message) {
        return new ApiResponse<>(code, false, message, null, Instant.now().toEpochMilli());
    }
}
