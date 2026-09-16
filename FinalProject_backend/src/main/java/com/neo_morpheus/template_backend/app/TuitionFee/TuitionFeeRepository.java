package com.neo_morpheus.template_backend.app.TuitionFee;

import com.neo_morpheus.template_backend.app.TuitionFee.Domain.TuitionFee;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface TuitionFeeRepository extends JpaRepository<TuitionFee, UUID>, JpaSpecificationExecutor<TuitionFee> {

    List<TuitionFee> findByVersionId(UUID versionId);

    List<TuitionFee> findByVersionIdAndGradeIdAndTeachingMethodId(UUID versionId, UUID gradeId, UUID teachingMethodId);

    Optional<TuitionFee> findByVersionIdAndGradeIdAndTeachingMethodIdAndTeacherLevelId(
        UUID versionId,
        UUID gradeId,
        UUID teachingMethodId,
        UUID teacherLevelId
    );
}
