package com.neo_morpheus.template_backend.app.Bill.Domain.Refund;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "bill_refund_item")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class BillRefundItem {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "refund_id", nullable = false)
    private BillRefund refund;

    @Column(name = "bill_item_id", nullable = false, columnDefinition = "uuid")
    private UUID billItemId;

    @Column(name = "subject_id", nullable = false, columnDefinition = "uuid")
    private UUID subjectId;

    @Column(name = "teaching_method_id", nullable = false, columnDefinition = "uuid")
    private UUID teachingMethodId;

    @Column(name = "refund_classes", nullable = false)
    private Integer refundClasses;

    @Column(name = "refund_hours", nullable = false, precision = 10, scale = 2)
    private BigDecimal refundHours;

    @Column(name = "refund_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal refundAmount;
}
