package com.neo_morpheus.template_backend.app.Template;

import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TemplateRepository extends JpaRepository<Template, UUID>, JpaSpecificationExecutor<Template> {

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(t.id, t.name) from Template t order by t.name asc")
    List<SelectionView> findSelections();

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(t.id, t.name) from Template t where t.deptId in :deptIds order by t.name asc")
    List<SelectionView> findSelectionsByDeptIds(@Param("deptIds") Collection<UUID> deptIds);

    Optional<Template> findByName(String name);

    Optional<Template> findByIdAndDeptIdIn(UUID id, Collection<UUID> deptIds);
}
