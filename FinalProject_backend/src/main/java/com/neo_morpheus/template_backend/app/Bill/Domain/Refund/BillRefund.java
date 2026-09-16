package com.neo_morpheus.template_backend.app.Bill.Domain.Refund;

import com.neo_morpheus.template_backend.common.BaseEntity;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "bill_refund")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class BillRefund extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "bill_id", nullable = false, columnDefinition = "uuid")
    private UUID billId;

    @Column(name = "student_id", nullable = false, columnDefinition = "uuid")
    private UUID studentId;

    @Column(name = "refund_total_classes", nullable = false)
    private Integer refundTotalClasses;

    @Column(name = "refund_total_hours", nullable = false, precision = 10, scale = 2)
    private BigDecimal refundTotalHours;

    @Column(name = "refund_total_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal refundTotalAmount;

    @Column(name = "comment")
    private String comment;

    @OneToMany(mappedBy = "refund", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<BillRefundItem> items = new ArrayList<>();

    public void replaceItems(List<BillRefundItem> newItems) {
        items.clear();
        if (newItems == null || newItems.isEmpty()) {
            return;
        }
        for (BillRefundItem item : newItems) {
            item.setRefund(this);
            items.add(item);
        }
    }
}
