package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.Refund.BillRefund;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillRefundRepository extends JpaRepository<BillRefund, UUID> {
}
