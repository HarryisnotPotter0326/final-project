package com.neo_morpheus.template_backend.app.BasicGuidanceFee;

import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.BasicGuidanceFee;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BasicGuidanceFeeRepository extends JpaRepository<BasicGuidanceFee, UUID>, JpaSpecificationExecutor<BasicGuidanceFee> {

    @Query(value = """
        SELECT fee FROM basic_guidance_fee
        WHERE formal = :formal
          AND teacher_level_id = :teacherLevelId
          AND grades @> cast(:grades AS jsonb)
          AND grades <@ cast(:grades AS jsonb)
          AND is_deleted = false
        LIMIT 1
        """, nativeQuery = true)
    Optional<BigDecimal> findFee(
        @Param("formal") String formal,
        @Param("teacherLevelId") UUID teacherLevelId,
        @Param("grades") String gradesJson
    );

    @Query(value = """
        SELECT fee FROM basic_guidance_fee
        WHERE formal = :formal
          AND teacher_level_id = :teacherLevelId
          AND grades IS NULL
          AND is_deleted = false
        LIMIT 1
        """, nativeQuery = true)
    Optional<BigDecimal> findFeeWithNullGrades(
        @Param("formal") String formal,
        @Param("teacherLevelId") UUID teacherLevelId
    );

    @Query(value = """
        SELECT fee FROM basic_guidance_fee
        WHERE formal = :formal
          AND teacher_level_id = :teacherLevelId
          AND teaching_method_id = :teachingMethodId
          AND grades @> cast(:grades AS jsonb)
          AND grades <@ cast(:grades AS jsonb)
          AND is_deleted = false
        LIMIT 1
        """, nativeQuery = true)
    Optional<BigDecimal> findFeeForHourlyWage(
        @Param("formal") String formal,
        @Param("teacherLevelId") UUID teacherLevelId,
        @Param("teachingMethodId") UUID teachingMethodId,
        @Param("grades") String gradesJson
    );
}