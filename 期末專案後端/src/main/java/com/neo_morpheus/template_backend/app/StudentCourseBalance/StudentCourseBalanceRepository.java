package com.neo_morpheus.template_backend.app.StudentCourseBalance;

import com.neo_morpheus.template_backend.app.StudentCourseBalance.Domain.StudentCourseBalance;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StudentCourseBalanceRepository extends JpaRepository<StudentCourseBalance, UUID> {

    Optional<StudentCourseBalance> findByStudentIdAndSubjectIdAndTeachingMethodId(
        UUID studentId,
        UUID subjectId,
        UUID teachingMethodId
    );

    void deleteByStudentIdAndSubjectIdAndTeachingMethodId(
        UUID studentId,
        UUID subjectId,
        UUID teachingMethodId
    );

    @Query("""
        select scb
        from StudentCourseBalance scb
        join Student s on s.id = scb.studentId
        where s.deptId in :deptIds
          and scb.remainingHours > :threshold
        """)
    List<StudentCourseBalance> findPositiveBalancesByDeptIds(
        @Param("deptIds") Collection<UUID> deptIds,
        @Param("threshold") BigDecimal threshold
    );

    @Query("""
        select scb
        from StudentCourseBalance scb
        join Student s on s.id = scb.studentId
        where s.deptId in :deptIds
          and scb.subjectId = :subjectId
          and scb.teachingMethodId = :teachingMethodId
          and scb.remainingHours > :threshold
        """)
    List<StudentCourseBalance> findPositiveBalancesByDeptIdsAndCourseType(
        @Param("deptIds") Collection<UUID> deptIds,
        @Param("subjectId") UUID subjectId,
        @Param("teachingMethodId") UUID teachingMethodId,
        @Param("threshold") BigDecimal threshold
    );

    @Query("""
        select scb
        from StudentCourseBalance scb
        join Student s on s.id = scb.studentId
        where s.continuing = true
          and scb.purchasedHours > :zero
          and scb.remainingHours > :zero
          and scb.remainingHours <= (scb.purchasedHours * :thresholdRate)
        """)
    List<StudentCourseBalance> findAutoBillCandidates(
        @Param("zero") BigDecimal zero,
        @Param("thresholdRate") BigDecimal thresholdRate
    );

    @Query("""
        select scb
        from StudentCourseBalance scb
        join Student s on s.id = scb.studentId
        where s.deptId in :deptIds
          and s.continuing = true
          and scb.purchasedHours > :zero
          and scb.remainingHours > :zero
          and scb.remainingHours <= (scb.purchasedHours * :thresholdRate)
        """)
    List<StudentCourseBalance> findAutoBillCandidatesByDeptIds(
        @Param("deptIds") Collection<UUID> deptIds,
        @Param("zero") BigDecimal zero,
        @Param("thresholdRate") BigDecimal thresholdRate
    );
}
