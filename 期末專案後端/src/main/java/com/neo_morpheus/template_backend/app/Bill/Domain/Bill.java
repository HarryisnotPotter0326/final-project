package com.neo_morpheus.template_backend.app.Bill.Domain;

import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.common.BaseEntity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "bill")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class Bill extends BaseEntity {

    private static final long DEFAULT_PAYMENT_DEADLINE_DAYS = 7L;

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "student", nullable = false)
    private Student student;

    @Column(name = "grade", columnDefinition = "uuid")
    private UUID grade;

    @Column(name = "tuition_fee_version_id", columnDefinition = "uuid")
    private UUID tuitionFeeVersionId;

    @Column(name = "proxy_payment", nullable = false, precision = 10, scale = 2)
    private BigDecimal proxyPayment;

    @Column(name = "deposit_paid", nullable = false, precision = 10, scale = 2)
    private BigDecimal depositPaid;

    @Column(name = "addtional_take_off", nullable = false, precision = 10, scale = 2)
    private BigDecimal addtionalTakeOff;

    @Column(name = "total_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalFee;

    @Column(name = "payment_time")
    private LocalDateTime paymentTime;

    @Column(name = "payment_deadline", nullable = false)
    private LocalDateTime paymentDeadline;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private BillStatus status = BillStatus.未繳費;

    @Column(name = "branch_notified", nullable = false)
    private Boolean branchNotified = false;

    @Column(name = "parent_notified", nullable = false)
    private Boolean parentNotified = false;

    @Column(name = "comment")
    private String comment;

    @OneToMany(mappedBy = "bill", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<BillItem> items = new ArrayList<>();

    public void replaceItems(List<BillItem> newItems) {
        items.clear();
        if (newItems == null || newItems.isEmpty()) {
            return;
        }

        for (BillItem item : newItems) {
            item.setBill(this);
            items.add(item);
        }
    }

    @PrePersist
    public void prePersistBillDefaults() {
        if (branchNotified == null) {
            branchNotified = false;
        }

        if (parentNotified == null) {
            parentNotified = false;
        }

        if (paymentDeadline == null) {
            paymentDeadline = LocalDateTime.now().plusDays(DEFAULT_PAYMENT_DEADLINE_DAYS);
        }

        if (status == null) {
            status = BillStatus.未繳費;
        }
    }

    public enum BillStatus {
        未繳費,
        已繳費,
        已通知,
        已退費
    }
}
