package com.neo_morpheus.template_backend.app.TutorDuty.Domain;

import com.neo_morpheus.template_backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "tutor_duty")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class TutorDuty extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "template_id", columnDefinition = "uuid")
    private UUID templateId;

    @Column(name = "tutor_curriculum_id", columnDefinition = "uuid")
    private UUID tutorCurriculumId;

    @Column(name = "teacher_id", nullable = false, columnDefinition = "uuid")
    private UUID teacherId;

    @Column(name = "date", nullable = false)
    private LocalDate date;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(name = "comment")
    private String comment;
}
