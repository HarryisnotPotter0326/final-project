package com.neo_morpheus.template_backend.app.Course.Domain.Dto;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record CourseViewModal(
    UUID id,
    String type,
    UUID deptId,
    UUID templateId,
    UUID curriculumId,
    UUID subjectId,
    String subjectName,
    UUID teachingMethodId,
    String teachingMethodName,
    LocalDate date,
    LocalTime startTime,
    LocalTime endTime,
    String comment,
    UUID teacherId,
    String teacherName,
    List<UUID> studentIdList,
    List<String> studentNames,
    List<CourseAttendViewModal> attends
) {
}
