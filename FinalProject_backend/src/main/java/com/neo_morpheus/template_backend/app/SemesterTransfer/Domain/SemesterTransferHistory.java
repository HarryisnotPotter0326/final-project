package com.neo_morpheus.template_backend.app.SemesterTransfer.Domain;

import com.neo_morpheus.template_backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "semester_transfer_history")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class SemesterTransferHistory extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "transfer_year", nullable = false)
    private Integer transferYear;

    @Enumerated(EnumType.STRING)
    @Column(name = "trigger_type", nullable = false, length = 20)
    private SemesterTransferTriggerType triggerType;

    @Column(name = "transferred_student_count", nullable = false)
    private Integer transferredStudentCount;
}
