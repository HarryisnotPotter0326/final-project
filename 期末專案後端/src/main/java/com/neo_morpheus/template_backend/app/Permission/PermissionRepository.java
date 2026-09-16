package com.neo_morpheus.template_backend.app.Permission;

import com.neo_morpheus.template_backend.app.Permission.Domain.Permission;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PermissionRepository extends JpaRepository<Permission, UUID> {
    @Query("""
        select distinct p
        from UserRoleDept urd
        join Role r on r.id = urd.id.roleId
        join r.group g
        join g.permissions p
        where urd.id.userId = :userId
          and urd.id.roleId = :roleId
        """)
    Set<Permission> findPermissionsByUserIdAndRoleId(@Param("userId") UUID userId, @Param("roleId") UUID roleId);

    Page<Permission> findByModule(String module, Pageable pageable);
}
