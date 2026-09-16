package com.neo_morpheus.template_backend.app.TuitionFeeVersion;

import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.TuitionFeeVersion;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface TuitionFeeVersionRepository extends JpaRepository<TuitionFeeVersion, UUID>, JpaSpecificationExecutor<TuitionFeeVersion> {

    Optional<TuitionFeeVersion> findFirstByEffectiveDateLessThanEqualOrderByEffectiveDateDesc(LocalDate date);

    boolean existsByEffectiveDate(LocalDate effectiveDate);

    boolean existsByEffectiveDateAndIdNot(LocalDate effectiveDate, UUID id);

    Optional<TuitionFeeVersion> findFirstByEffectiveDateGreaterThanOrderByEffectiveDateAsc(LocalDate date);

    Optional<TuitionFeeVersion> findFirstByOrderByEffectiveDateDesc();

    Page<TuitionFeeVersion> findByNameContainingIgnoreCase(String name, Pageable pageable);

    List<TuitionFeeVersion> findAllByOrderByEffectiveDateDesc();
}
