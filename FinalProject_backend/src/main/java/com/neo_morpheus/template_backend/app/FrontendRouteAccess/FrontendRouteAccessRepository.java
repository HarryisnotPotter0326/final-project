package com.neo_morpheus.template_backend.app.FrontendRouteAccess;

import com.neo_morpheus.template_backend.app.FrontendRouteAccess.Domain.FrontendRouteAccessRule;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FrontendRouteAccessRepository extends JpaRepository<FrontendRouteAccessRule, UUID> {

    @Query(value = """
        SELECT *
        FROM frontend_route_access_rule
        WHERE status = 'active'
          AND (
            (:deptId IS NOT NULL AND (dept_id = :deptId OR dept_id IS NULL))
            OR (:deptId IS NULL AND dept_id IS NULL)
          )
          AND (role_id = :roleId OR role_id IS NULL)
        ORDER BY
          CASE WHEN :deptId IS NOT NULL AND dept_id = :deptId THEN 1 ELSE 0 END DESC,
          CASE WHEN role_id = :roleId THEN 1 ELSE 0 END DESC,
          priority DESC,
          updated_at DESC
        LIMIT 1
        """, nativeQuery = true)
    Optional<FrontendRouteAccessRule> findBestMatch(@Param("deptId") UUID deptId, @Param("roleId") UUID roleId);
}
