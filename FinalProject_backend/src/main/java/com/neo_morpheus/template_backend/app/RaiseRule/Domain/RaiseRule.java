package com.neo_morpheus.template_backend.app.RaiseRule.Domain;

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
@Table(name = "raise_rule")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class RaiseRule extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "teacher_id", columnDefinition = "uuid")
    private UUID teacherId;

    @Column(name = "student_id", columnDefinition = "uuid")
    private UUID studentId;

    @Column(name = "formal", length = 10)
    private String formal;

    @Column(name = "teacher_level_id", columnDefinition = "uuid")
    private UUID teacherLevelId;

    @Column(name = "subject_id", columnDefinition = "uuid")
    private UUID subjectId;

    @Column(name = "amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;
}
