package com.neo_morpheus.template_backend.app.Bill.Domain;

import jakarta.persistence.Column;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinColumns;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.io.Serial;
import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "bill_history")
@IdClass(BillHistory.BillHistoryId.class)
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class BillHistory {

    @Id
    @Column(name = "bill_id", nullable = false, columnDefinition = "uuid")
    private UUID billId;

    @Id
    @Column(name = "version", nullable = false)
    private Integer version;

    @Column(name = "student", nullable = false, columnDefinition = "uuid")
    private UUID student;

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

    @Column(name = "comment")
    private String comment;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "created_by", nullable = false, columnDefinition = "uuid")
    private UUID createdBy;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumns({
        @JoinColumn(name = "bill_history_id", referencedColumnName = "bill_id", insertable = false, updatable = false),
        @JoinColumn(name = "version", referencedColumnName = "version", insertable = false, updatable = false)
    })
    private List<BillHistoryItem> items = new ArrayList<>();

    @NoArgsConstructor
    @AllArgsConstructor
    @Getter
    @Setter
    public static class BillHistoryId implements Serializable {
        @Serial
        private static final long serialVersionUID = 1L;

        private UUID billId;
        private Integer version;

        @Override
        public boolean equals(Object o) {
            if (this == o) {
                return true;
            }
            if (o == null || getClass() != o.getClass()) {
                return false;
            }
            BillHistoryId that = (BillHistoryId) o;
            return Objects.equals(billId, that.billId) && Objects.equals(version, that.version);
        }

        @Override
        public int hashCode() {
            return Objects.hash(billId, version);
        }
    }
}
