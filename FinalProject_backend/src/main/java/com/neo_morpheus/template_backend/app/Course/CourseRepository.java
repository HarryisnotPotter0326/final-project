package com.neo_morpheus.template_backend.app.Course;

import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CourseRepository extends JpaRepository<Course, UUID> {

    /**
     * 堂課等待點名（UC-18 分部待辦統計）：可管理分部中已結束、有學生，但沒有任何學生登錄時數的課程數。
     * 依 UC-04，時數大於 0 視為已點名（is_registered = true）。
     */
    @Query("""
        select count(c) from Course c
        where c.deptId in :deptIds
          and (c.date < :today or (c.date = :today and c.endTime <= :nowTime))
          and exists (
              select 1 from CourseAttend a
              where a.courseId = c.id
                and a.role = com.neo_morpheus.template_backend.common.AttendanceType.Student
          )
          and not exists (
              select 1 from CourseAttend a
              where a.courseId = c.id
                and a.role = com.neo_morpheus.template_backend.common.AttendanceType.Student
                and a.isRegistered = true
          )
        """)
    long countPendingAttendance(
        @Param("deptIds") Collection<UUID> deptIds,
        @Param("today") LocalDate today,
        @Param("nowTime") java.time.LocalTime nowTime
    );

    @Query(value = """
        select distinct c.*
        from course c
        where (:type is null or c.type = :type)
          and (:subjectId is null or c.subject_id = :subjectId)
          and (:dateFrom is null or c.date >= :dateFrom)
          and (:dateTo is null or c.date <= :dateTo)
          and c.is_deleted = false
          and c.dept_id in (:deptIds)
          and (
              :studentName is null or :studentName = '' or exists (
                  select 1
                  from course_attend ca
                  join student s on s.id = ca.person_id
                  where ca.course_id = c.id
                    and ca.role = 'Student'
                    and lower(s.name) like lower(concat('%', :studentName, '%'))
              )
          )
          and (
              :teacherName is null or :teacherName = '' or exists (
                  select 1
                  from course_attend ca
                  join teacher t on t.id = ca.person_id
                  where ca.course_id = c.id
                    and ca.role = 'Teacher'
                    and lower(t.name) like lower(concat('%', :teacherName, '%'))
              )
          )
        """,
        countQuery = """
        select count(distinct c.id)
        from course c
        where (:type is null or c.type = :type)
          and (:subjectId is null or c.subject_id = :subjectId)
          and (:dateFrom is null or c.date >= :dateFrom)
          and (:dateTo is null or c.date <= :dateTo)
          and c.is_deleted = false
          and c.dept_id in (:deptIds)
          and (
              :studentName is null or :studentName = '' or exists (
                  select 1
                  from course_attend ca
                  join student s on s.id = ca.person_id
                  where ca.course_id = c.id
                    and ca.role = 'Student'
                    and lower(s.name) like lower(concat('%', :studentName, '%'))
              )
          )
          and (
              :teacherName is null or :teacherName = '' or exists (
                  select 1
                  from course_attend ca
                  join teacher t on t.id = ca.person_id
                  where ca.course_id = c.id
                    and ca.role = 'Teacher'
                    and lower(t.name) like lower(concat('%', :teacherName, '%'))
              )
          )
        """,
        nativeQuery = true)
    Page<Course> search(
        @Param("studentName") String studentName,
        @Param("teacherName") String teacherName,
        @Param("type") String type,
        @Param("subjectId") UUID subjectId,
        @Param("dateFrom") LocalDate dateFrom,
        @Param("dateTo") LocalDate dateTo,
        @Param("deptIds") Collection<UUID> deptIds,
        Pageable pageable
    );

    Optional<Course> findByIdAndDeptIdIn(UUID id, Collection<UUID> deptIds);

    List<Course> findByDateBetweenAndDeptIdIn(LocalDate startDate, LocalDate endDate, Collection<UUID> deptIds);

    List<Course> findByDateBetween(LocalDate startDate, LocalDate endDate);

    List<Course> findByTemplateIdAndDateBetween(UUID templateId, LocalDate startDate, LocalDate endDate);

    boolean existsByCurriculumIdAndDateAndStartTimeAndEndTime(UUID curriculumId, LocalDate date, java.time.LocalTime startTime, java.time.LocalTime endTime);
}
