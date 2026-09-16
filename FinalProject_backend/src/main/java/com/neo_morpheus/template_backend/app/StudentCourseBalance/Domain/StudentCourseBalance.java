package com.neo_morpheus.template_backend.app.StudentCourseBalance.Domain;

import com.neo_morpheus.template_backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "student_course_balance")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class StudentCourseBalance extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "student_id", nullable = false, columnDefinition = "uuid")
    private UUID studentId;

    @Column(name = "subject_id", nullable = false, columnDefinition = "uuid")
    private UUID subjectId;

    @Column(name = "teaching_method_id", nullable = false, columnDefinition = "uuid")
    private UUID teachingMethodId;

    @Column(name = "latest_numbers_of_week_id", columnDefinition = "uuid")
    private UUID latestNumbersOfWeekId;

    @Column(name = "purchased_hours", nullable = false, precision = 10, scale = 2)
    private BigDecimal purchasedHours;

    @Column(name = "consumed_hours", nullable = false, precision = 10, scale = 2)
    private BigDecimal consumedHours;

    @Column(name = "remaining_hours", nullable = false, precision = 10, scale = 2)
    private BigDecimal remainingHours;
}
