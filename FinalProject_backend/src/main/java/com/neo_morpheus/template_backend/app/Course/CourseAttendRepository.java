package com.neo_morpheus.template_backend.app.Course;

import com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CourseAttendRepository extends JpaRepository<CourseAttend, UUID> {
    @Query("""
        select ca from CourseAttend ca join Course c on c.id = ca.courseId
        where ca.role = com.neo_morpheus.template_backend.common.AttendanceType.Student
          and ca.personId = :studentId and c.subjectId = :subjectId
          and c.teachingMethodId = :teachingMethodId
        """)
    List<CourseAttend> findStudentReservations(
        @Param("studentId") UUID studentId,
        @Param("subjectId") UUID subjectId,
        @Param("teachingMethodId") UUID teachingMethodId
    );
    List<CourseAttend> findByCourseId(UUID courseId);

    List<CourseAttend> findByCourseIdIn(List<UUID> courseIds);

    void deleteByCourseId(UUID courseId);

    @Query("""
        select ca
        from CourseAttend ca
        join Course c on c.id = ca.courseId
        where ca.role = com.neo_morpheus.template_backend.common.AttendanceType.Student
          and ca.personId in :studentIds
          and ca.isRegistered = true
        """)
    List<CourseAttend> findRegisteredStudentAttendsByStudentIds(@Param("studentIds") Set<UUID> studentIds);

    @Query("""
        select ca
        from CourseAttend ca
        join Course c on c.id = ca.courseId
        where ca.role = com.neo_morpheus.template_backend.common.AttendanceType.Student
          and ca.personId in :studentIds
          and c.date between :startDate and :endDate
        """)
    List<CourseAttend> findStudentAttendsByStudentIdsAndCourseDateBetween(
        @Param("studentIds") Set<UUID> studentIds,
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );

    @Query("""
        select ca
        from CourseAttend ca
        join Course c on c.id = ca.courseId
        where ca.role = com.neo_morpheus.template_backend.common.AttendanceType.Student
          and ca.personId in :studentIds
          and c.subjectId = :subjectId
          and c.teachingMethodId = :teachingMethodId
          and ca.isRegistered = true
        """)
    List<CourseAttend> findRegisteredStudentAttendsByStudentsAndCourseType(
        @Param("studentIds") Set<UUID> studentIds,
        @Param("subjectId") UUID subjectId,
        @Param("teachingMethodId") UUID teachingMethodId
    );

    @Query(value = """
        select distinct ca.person_id
        from course_attend ca
        join course c on c.id = ca.course_id
        where ca.role = 'Teacher'
          and c.date = :date
          and c.start_time < :endTime
          and c.end_time > :startTime
        """, nativeQuery = true)
    Set<UUID> findOccupiedTeacherIdsByCourseTime(
        @Param("date") LocalDate date,
        @Param("startTime") LocalTime startTime,
        @Param("endTime") LocalTime endTime
    );
}
