package com.neo_morpheus.template_backend.app.School;

import com.neo_morpheus.template_backend.app.School.Domain.School;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface SchoolRepository extends JpaRepository<School, UUID>, JpaSpecificationExecutor<School> {

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(s.id, s.name) from School s")
    List<SelectionView> findSelections();
}
