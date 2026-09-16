package com.neo_morpheus.template_backend.app.TutorCurriculum;

import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.TutorCurriculum;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface TutorCurriculumRepository extends JpaRepository<TutorCurriculum, UUID>, JpaSpecificationExecutor<TutorCurriculum> {
    List<TutorCurriculum> findByTemplateIdOrderByWeekAscStartTimeAsc(UUID templateId);

    Optional<TutorCurriculum> findByIdAndTemplateIdIn(UUID id, Collection<UUID> templateIds);

    List<TutorCurriculum> findByTemplateIdInOrderByWeekAscStartTimeAsc(Collection<UUID> templateIds);
}
