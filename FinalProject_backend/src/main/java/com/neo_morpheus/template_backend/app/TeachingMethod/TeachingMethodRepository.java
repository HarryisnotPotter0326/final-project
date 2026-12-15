package com.neo_morpheus.template_backend.app.TeachingMethod;

import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.TeachingMethod;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface TeachingMethodRepository extends JpaRepository<TeachingMethod, UUID>, JpaSpecificationExecutor<TeachingMethod> {

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(t.id, t.name) from TeachingMethod t")
    List<SelectionView> findSelections();

    Optional<TeachingMethod> findByName(String name);
}
