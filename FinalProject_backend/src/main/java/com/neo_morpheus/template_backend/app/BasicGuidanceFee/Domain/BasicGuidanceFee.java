package com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain;

import com.neo_morpheus.template_backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "basic_guidance_fee")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class BasicGuidanceFee extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "formal", nullable = false, length = 10)
    private String formal;

    @Column(name = "teacher_level_id", nullable = false, columnDefinition = "uuid")
    private UUID teacherLevelId;

    @Column(name = "teaching_method_id", nullable = false, columnDefinition = "uuid")
    private UUID teachingMethodId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "grades", columnDefinition = "jsonb")
    private List<UUID> grades;

    @Column(name = "fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal fee;
}
