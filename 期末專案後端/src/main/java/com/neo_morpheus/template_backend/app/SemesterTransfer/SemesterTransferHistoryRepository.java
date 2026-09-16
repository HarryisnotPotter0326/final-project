package com.neo_morpheus.template_backend.app.SemesterTransfer;

import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.SemesterTransferHistory;
import java.util.Optional;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SemesterTransferHistoryRepository extends JpaRepository<SemesterTransferHistory, UUID> {
    boolean existsByTransferYear(Integer transferYear);

    Optional<SemesterTransferHistory> findByTransferYear(Integer transferYear);

    List<SemesterTransferHistory> findAllByOrderByTransferYearDesc();
}
