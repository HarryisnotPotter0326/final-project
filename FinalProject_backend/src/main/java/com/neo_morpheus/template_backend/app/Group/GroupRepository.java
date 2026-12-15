package com.neo_morpheus.template_backend.app.Group;

import com.neo_morpheus.template_backend.app.Group.Domain.Group;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.domain.Status;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface GroupRepository extends JpaRepository<Group, UUID> {
    
    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(g.id, g.name) from Group g where g.status = :status")
    List<SelectionView> findSelections(Status status);
}
