package com.neo_morpheus.template_backend.app.Curriculum;

import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface CurriculumRepository extends JpaRepository<Curriculum, UUID>, JpaSpecificationExecutor<Curriculum> {
    List<Curriculum> findByTemplateIdOrderByWeekAscStartTimeAsc(UUID templateId);

    Optional<Curriculum> findByIdAndTemplateIdIn(UUID id, Collection<UUID> templateIds);

    List<Curriculum> findByTemplateIdInOrderByWeekAscStartTimeAsc(Collection<UUID> templateIds);
}
