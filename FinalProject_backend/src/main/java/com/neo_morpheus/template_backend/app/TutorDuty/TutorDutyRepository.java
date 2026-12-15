package com.neo_morpheus.template_backend.app.TutorDuty;

import com.neo_morpheus.template_backend.app.TutorDuty.Domain.TutorDuty;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TutorDutyRepository extends JpaRepository<TutorDuty, UUID> {

    @Query("""
        select t
        from TutorDuty t
        where (:teacherId is null or t.teacherId = :teacherId)
          and (:dateFrom is null or t.date >= :dateFrom)
          and (:dateTo is null or t.date <= :dateTo)
        """)
    Page<TutorDuty> search(
        @Param("teacherId") UUID teacherId,
        @Param("dateFrom") LocalDate dateFrom,
        @Param("dateTo") LocalDate dateTo,
        Pageable pageable
    );

    @Query("""
        select td
        from TutorDuty td
        join Template t on t.id = td.templateId
        where t.deptId in :deptIds
          and (:teacherId is null or td.teacherId = :teacherId)
          and (:dateFrom is null or td.date >= :dateFrom)
          and (:dateTo is null or td.date <= :dateTo)
        """)
    Page<TutorDuty> searchByTemplateDeptIdIn(
        @Param("deptIds") Collection<UUID> deptIds,
        @Param("teacherId") UUID teacherId,
        @Param("dateFrom") LocalDate dateFrom,
        @Param("dateTo") LocalDate dateTo,
        Pageable pageable
    );

    boolean existsByTutorCurriculumIdAndDateAndStartTimeAndEndTime(UUID tutorCurriculumId, LocalDate date, LocalTime startTime, LocalTime endTime);

    List<TutorDuty> findByDateBetween(LocalDate startDate, LocalDate endDate);

    @Query("""
        select td
        from TutorDuty td
        join Template t on t.id = td.templateId
        where td.date between :startDate and :endDate
          and t.deptId in :deptIds
        """)
    List<TutorDuty> findByDateBetweenAndTemplateDeptIdIn(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate,
        @Param("deptIds") Collection<UUID> deptIds
    );
}
