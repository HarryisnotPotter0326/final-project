package com.neo_morpheus.template_backend.app.Curriculum;

import com.neo_morpheus.template_backend.app.Curriculum.Domain.CurriculumMember;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CurriculumMemberRepository extends JpaRepository<CurriculumMember, UUID> {
    List<CurriculumMember> findByCurriculumId(UUID curriculumId);

    List<CurriculumMember> findByCurriculumIdIn(List<UUID> curriculumIds);

    List<CurriculumMember> findByRoleAndPersonIdIn(String role, Collection<UUID> personIds);

    @Query("""
        select c
        from CurriculumMember cm
        join Curriculum c on c.id = cm.curriculumId
        where cm.role = 'Student'
          and cm.personId = :studentId
          and c.subjectId = :subjectId
          and c.teachingMethodId = :teachingMethodId
        order by c.week asc, c.startTime asc
        """)
    List<Curriculum> findStudentCurriculumsByCourseType(
        @Param("studentId") UUID studentId,
        @Param("subjectId") UUID subjectId,
        @Param("teachingMethodId") UUID teachingMethodId
    );

    void deleteByCurriculumId(UUID curriculumId);
}
