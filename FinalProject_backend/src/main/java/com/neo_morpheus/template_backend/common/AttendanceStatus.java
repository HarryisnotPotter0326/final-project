package com.neo_morpheus.template_backend.common;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum AttendanceStatus {
    出席("出席"),
    請假("請假"),
    曠課("曠課"),
    未點名("未點名"),
    早退晚到("早退晚到");

    private final String value;

    AttendanceStatus(String value) {
        this.value = value;
    }

    @JsonCreator
    public static AttendanceStatus fromValue(String value) {
        if (value == null) {
            return null;
        }
        for (AttendanceStatus status : values()) {
            if (status.value.equals(value)) {
                return status;
            }
        }
        throw new IllegalArgumentException("status 只允許 出席、請假、曠課、未點名、早退晚到");
    }

    @JsonValue
    public String getValue() {
        return value;
    }
}
