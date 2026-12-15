package com.neo_morpheus.template_backend.app.Dept.Relation;

import com.neo_morpheus.template_backend.app.Dept.Domain.DeptClosure;
import com.neo_morpheus.template_backend.app.Dept.Domain.DeptClosureId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DeptClosureRepository extends JpaRepository<DeptClosure, DeptClosureId> {

    List<DeptClosure> findByIdDescendantId(UUID descendantId);

    @Query("""
        select dc.id.descendantId
        from DeptClosure dc
        where dc.id.ancestorId in :ancestorIds
        """)
    List<UUID> findDescendantIdsByAncestorIds(@Param("ancestorIds") List<UUID> ancestorIds);

    @Query("""
        select coalesce(max(dc.depth), 0) + 1
        from DeptClosure dc
        where dc.id.descendantId = :deptId
        """)
    int findLevelByDeptId(@Param("deptId") UUID deptId);
}
