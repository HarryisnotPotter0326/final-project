package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BillRepository extends JpaRepository<Bill, UUID>, JpaSpecificationExecutor<Bill> {

    @Override
    @EntityGraph(attributePaths = {"student", "items"})
    Optional<Bill> findById(UUID id);

    @Override
    @EntityGraph(attributePaths = {"student", "items"})
    Page<Bill> findAll(Specification<Bill> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"student", "items"})
    Optional<Bill> findByIdAndStudentDeptIdIn(UUID id, Collection<UUID> deptIds);

    @EntityGraph(attributePaths = {"student", "items"})
    List<Bill> findByStudentDeptIdIn(Collection<UUID> deptIds);

    @EntityGraph(attributePaths = {"student", "items"})
    List<Bill> findByStudentIdAndStatus(UUID studentId, Bill.BillStatus status);

    @Query("""
        select case when count(b) > 0 then true else false end
        from Bill b
        join b.items i
        where b.student.id = :studentId
          and b.status = :status
          and i.subject = :subjectId
          and i.teachingMethod = :teachingMethodId
        """)
    boolean existsByStudentAndStatusAndCourseType(
        @Param("studentId") UUID studentId,
        @Param("status") Bill.BillStatus status,
        @Param("subjectId") UUID subjectId,
        @Param("teachingMethodId") UUID teachingMethodId
    );

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(b.id, cast(b.id as string)) from Bill b where b.student.deptId in :deptIds")
    List<SelectionView> findSelectionsByDeptIds(@Param("deptIds") Collection<UUID> deptIds);
}
