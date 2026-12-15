package com.neo_morpheus.template_backend.app.Student;

import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;

public interface StudentRepository extends JpaRepository<Student, UUID>, JpaSpecificationExecutor<Student> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Student s where s.id = :id")
    Optional<Student> lockById(@Param("id") UUID id);

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(s.id, s.name) from Student s")
    List<SelectionView> findSelections();

    Optional<Student> findByIdAndDeptIdIn(UUID id, Collection<UUID> deptIds);

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(s.id, s.name) from Student s where s.deptId in :deptIds")
    List<SelectionView> findSelectionsByDeptIds(@Param("deptIds") Collection<UUID> deptIds);

    List<Student> findByGradeIdIn(Collection<UUID> gradeIds);

    List<Student> findByContinuingTrue();
}
