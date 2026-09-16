package com.neo_morpheus.template_backend.common;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum AttendanceType {
    Teacher("Teacher"),
    Student("Student");

    private final String value;

    AttendanceType(String value) {
        this.value = value;
    }

    @JsonCreator
    public static AttendanceType fromValue(String value) {
        if (value == null) {
            return null;
        }
        for (AttendanceType type : values()) {
            if (type.value.equalsIgnoreCase(value)) {
                return type;
            }
        }
        throw new IllegalArgumentException("type 只允許 teacher 或 student");
    }

    @JsonValue
    public String getValue() {
        return value;
    }
}
