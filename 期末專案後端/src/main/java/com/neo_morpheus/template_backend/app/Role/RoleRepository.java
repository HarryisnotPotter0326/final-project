package com.neo_morpheus.template_backend.app.Role;

import com.neo_morpheus.template_backend.app.Role.Domain.Role;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.domain.Status;

public interface RoleRepository extends JpaRepository<Role, UUID> {

    @EntityGraph(attributePaths = "group")
    Optional<Role> findById(UUID id);

    @EntityGraph(attributePaths = {"group", "group.permissions"})
    @Query("select r from Role r where r.id = :id")
    Optional<Role> findByIdWithGroupPermissions(UUID id);

    @EntityGraph(attributePaths = "group")
    Page<Role> findAll(Pageable pageable);

    @Override
    @EntityGraph(attributePaths = "group")
    List<Role> findAll();

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(r.id, r.name) from Role r where r.status = :status")
    List<SelectionView> findSelections(Status status);
}
