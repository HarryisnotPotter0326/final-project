package com.neo_morpheus.template_backend.app.TutorDuty.Domain;

import com.neo_morpheus.template_backend.common.AttendanceStatus;
import com.neo_morpheus.template_backend.common.AttendanceType;
import com.neo_morpheus.template_backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "tutor_duty_attend")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class TutorDutyAttend extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 20)
    private AttendanceType role;

    @Column(name = "tutor_duty_id", nullable = false, columnDefinition = "uuid")
    private UUID tutorDutyId;

    @Column(name = "person_id", nullable = false, columnDefinition = "uuid")
    private UUID personId;

    @Column(name = "grade_id", columnDefinition = "uuid")
    private UUID gradeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "attend_status", nullable = false, length = 20)
    private AttendanceStatus attendStatus;

    @Column(name = "attend_hours", nullable = false, precision = 5, scale = 2)
    private BigDecimal attendHours;
}
