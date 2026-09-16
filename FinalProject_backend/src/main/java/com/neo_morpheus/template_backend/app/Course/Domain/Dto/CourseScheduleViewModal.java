package com.neo_morpheus.template_backend.app.Course.Domain.Dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record CourseScheduleViewModal(
    List<CourseScheduleDayViewModal> courses
) {

    public record CourseScheduleDayViewModal(
        LocalDate date,
        Integer week,
        List<CourseScheduleTutorViewModal> tutors,
        Map<String, Map<String, List<CourseScheduleCourseItemViewModal>>> course
    ) {
    }

    public record CourseScheduleTutorViewModal(
        @JsonProperty("tutor_id")
        UUID tutorId,
        String name
    ) {
    }

    public record CourseScheduleCourseItemViewModal(
        @JsonProperty("course_id")
        UUID courseId,
        @JsonProperty("student_name")
        String studentName,
        @JsonProperty("start_time")
        LocalTime startTime,
        @JsonProperty("end_time")
        LocalTime endTime,
        @JsonProperty("teacher_name")
        String teacherName,
        @JsonProperty("grade_name")
        String gradeName,
        @JsonProperty("subject_name")
        String subjectName
    ) {
    }
}
