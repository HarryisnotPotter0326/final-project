package com.neo_morpheus.template_backend.app.Teacher;

import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TeacherRepository extends JpaRepository<Teacher, UUID> {
    boolean existsByNationalId(String nationalId);

    boolean existsByNationalIdAndIdNot(String nationalId, UUID id);

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(t.id, t.name) from Teacher t")
    List<SelectionView> findSelections();

    @Query("""
        SELECT t
        FROM Teacher t
        WHERE (:name IS NULL OR :name = '' OR LOWER(t.name) LIKE LOWER(CONCAT('%', :name, '%')))
          AND (:hireDateStart IS NULL OR t.hireDate >= :hireDateStart)
          AND (:hireDateEnd IS NULL OR t.hireDate <= :hireDateEnd)
          AND (:trainingDateStart IS NULL OR t.trainingDate >= :trainingDateStart)
          AND (:trainingDateEnd IS NULL OR t.trainingDate <= :trainingDateEnd)
        """)
    Page<Teacher> search(
        @Param("name") String name,
        @Param("hireDateStart") LocalDate hireDateStart,
        @Param("hireDateEnd") LocalDate hireDateEnd,
        @Param("trainingDateStart") LocalDate trainingDateStart,
        @Param("trainingDateEnd") LocalDate trainingDateEnd,
        Pageable pageable
    );
}
