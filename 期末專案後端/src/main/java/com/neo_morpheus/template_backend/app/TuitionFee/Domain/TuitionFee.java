package com.neo_morpheus.template_backend.app.TuitionFee.Domain;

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
@Table(name = "tuition_fee")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class TuitionFee extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "version_id", nullable = false, columnDefinition = "uuid")
    private UUID versionId;

    @Column(name = "grade_id", nullable = false, columnDefinition = "uuid")
    private UUID gradeId;

    @Column(name = "teaching_method_id", nullable = false, columnDefinition = "uuid")
    private UUID teachingMethodId;

    @Column(name = "teacher_level_id", nullable = false, columnDefinition = "uuid")
    private UUID teacherLevelId;

    @Column(name = "fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal fee;

    @Column(name = "comment")
    private String comment;
}
