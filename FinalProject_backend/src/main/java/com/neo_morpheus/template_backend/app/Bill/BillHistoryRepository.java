package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.BillHistory;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillHistoryRepository extends JpaRepository<BillHistory, BillHistory.BillHistoryId> {

    Optional<BillHistory> findTopByBillIdOrderByVersionDesc(UUID billId);

    List<BillHistory> findByStudentOrderByCreatedAtDesc(UUID studentId);
}
