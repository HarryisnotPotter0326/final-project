package com.neo_morpheus.template_backend.app.Bill.Domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "bill_history_item")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class BillHistoryItem {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "bill_history_id", nullable = false, columnDefinition = "uuid")
    private UUID billHistoryId;

    @Column(name = "version", nullable = false)
    private Integer version;

    @Column(name = "subject", nullable = false, columnDefinition = "uuid")
    private UUID subject;

    @Column(name = "teaching_method", nullable = false, columnDefinition = "uuid")
    private UUID teachingMethod;

    @Column(name = "numbers_of_week", nullable = false, columnDefinition = "uuid")
    private UUID numbersOfWeek;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "teacher_level", nullable = false, columnDefinition = "jsonb")
    private Map<UUID, Integer> teacherLevel;

    @Column(name = "number_of_classes", nullable = false)
    private Integer numberOfClasses;

    @Column(name = "tuition_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal tuitionFee;

    @Column(name = "supplement_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal supplementFee;
}
