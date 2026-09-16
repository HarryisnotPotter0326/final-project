package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.Refund.BillRefundItem;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BillRefundItemRepository extends JpaRepository<BillRefundItem, UUID> {

    List<BillRefundItem> findByBillItemIdIn(Collection<UUID> billItemIds);

    @Query("""
        select coalesce(sum(i.refundHours), 0)
        from BillRefundItem i
        join i.refund r
        where r.studentId = :studentId
          and i.subjectId = :subjectId
          and i.teachingMethodId = :teachingMethodId
        """)
    BigDecimal sumRefundHoursByStudentAndCourseType(
        @Param("studentId") UUID studentId,
        @Param("subjectId") UUID subjectId,
        @Param("teachingMethodId") UUID teachingMethodId
    );
}
