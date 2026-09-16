package com.neo_morpheus.template_backend.app.StudentClassBalanceLedger;

import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain.StudentClassBalanceLedger;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain.StudentClassBalanceLedger.SourceType;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StudentClassBalanceLedgerRepository extends JpaRepository<StudentClassBalanceLedger, UUID> {

    List<StudentClassBalanceLedger> findBySourceTypeAndSourceId(SourceType sourceType, UUID sourceId);

    long countBySourceTypeAndSourceId(SourceType sourceType, UUID sourceId);

    @Query("""
        select coalesce(sum(l.deltaHours), 0)
        from StudentClassBalanceLedger l
        where l.studentId = :studentId
        """)
    BigDecimal sumDeltaHoursByStudentId(@Param("studentId") UUID studentId);
}
