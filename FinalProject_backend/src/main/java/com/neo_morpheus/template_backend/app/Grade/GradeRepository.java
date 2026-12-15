package com.neo_morpheus.template_backend.app.Grade;

import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface GradeRepository extends JpaRepository<Grade, UUID>, JpaSpecificationExecutor<Grade> {

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(g.id, g.name) from Grade g order by g.sortOrder asc")
    List<SelectionView> findSelections();

    List<Grade> findAllByOrderBySortOrderAsc();
}
