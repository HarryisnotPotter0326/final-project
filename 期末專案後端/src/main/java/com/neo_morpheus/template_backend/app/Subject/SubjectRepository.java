package com.neo_morpheus.template_backend.app.Subject;

import com.neo_morpheus.template_backend.app.Subject.Domain.Subject;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface SubjectRepository extends JpaRepository<Subject, UUID>, JpaSpecificationExecutor<Subject> {

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(s.id, s.name) from Subject s")
    List<SelectionView> findSelections();
}
