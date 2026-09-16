package com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain;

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
@Table(name = "student_class_balance_ledger")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class StudentClassBalanceLedger extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "student_id", nullable = false, columnDefinition = "uuid")
    private UUID studentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 50)
    private SourceType sourceType;

    @Column(name = "source_id", nullable = false, columnDefinition = "uuid")
    private UUID sourceId;

    @Column(name = "source_version", nullable = false)
    private Integer sourceVersion;

    @Column(name = "delta_hours", nullable = false, precision = 10, scale = 2)
    private BigDecimal deltaHours;

    @Column(name = "remark", length = 255)
    private String remark;

    public enum SourceType {
        BILL,
        COURSE_ATTEND,
        REFUND
    }
}
