package com.neo_morpheus.template_backend.app.User.Relation;

import com.neo_morpheus.template_backend.app.User.Domain.Relation.UserRoleDept;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.UserRoleDeptId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRoleDeptRepository extends JpaRepository<UserRoleDept, UserRoleDeptId> {

    List<UserRoleDept> findByIdUserId(UUID userId);

    List<UserRoleDept> findByIdUserIdIn(List<UUID> userIds);

    @Query("""
        select urd
        from UserRoleDept urd
        join fetch urd.role
        join fetch urd.dept
        where urd.id.userId in :userIds
        """)
    List<UserRoleDept> findByUserIdInWithRoleAndDept(@Param("userIds") List<UUID> userIds);

    List<UserRoleDept> findByIdUserIdAndIdRoleId(UUID userId, UUID roleId);

    @Query("select urd.id.deptId from UserRoleDept urd where urd.id.userId = :userId and urd.id.roleId = :roleId")
    List<UUID> findDeptIdsByUserIdAndRoleId(@Param("userId") UUID userId, @Param("roleId") UUID roleId);

    List<UserRoleDept> findByIdUserIdAndIdDeptId(UUID userId, UUID deptId);

    void deleteByIdUserIdAndIdRoleId(UUID userId, UUID roleId);

    void deleteByIdUserIdAndIdDeptId(UUID userId, UUID deptId);

    void deleteByIdUserId(UUID userId);
}
