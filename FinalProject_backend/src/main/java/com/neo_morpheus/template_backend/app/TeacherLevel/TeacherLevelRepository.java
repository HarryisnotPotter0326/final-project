package com.neo_morpheus.template_backend.app.TeacherLevel;

import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.TeacherLevelItem;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface TeacherLevelRepository extends JpaRepository<TeacherLevelItem, UUID>, JpaSpecificationExecutor<TeacherLevelItem> {

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(t.id, t.name) from TeacherLevelItem t")
    List<SelectionView> findSelections();
}
