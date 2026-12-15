package com.neo_morpheus.template_backend.app.User.Domain;

import com.neo_morpheus.template_backend.app.User.Domain.Relation.UserRoleDept;
import com.neo_morpheus.template_backend.common.BaseEntity;
import com.neo_morpheus.template_backend.domain.UserStatus;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;

import java.util.HashSet;
import java.util.List;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "user")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class User extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "account", nullable = false, length = 255)
    private String account;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String password;

    @Column(name = "email", length = 255)
    private String email;

    @Column(name = "last_login_at")
    private LocalDateTime lastLoginAt;

    @Column(name = "last_failed_login_at")
    private LocalDateTime lastFailedLoginAt;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "status", nullable = false, columnDefinition = "user_status_enum")
    private UserStatus status = UserStatus.active;

    @Column(name = "comment")
    private String comment;

    @Column(name = "current_role_id", columnDefinition = "uuid")
    private UUID currentRoleId;

    @OneToMany(mappedBy = "user", fetch = FetchType.LAZY)
    private Set<UserRoleDept> userRoleDepts = new HashSet<>();

    @Transient
    public UUID getRoleId() {
        return currentRoleId;
    }

    @Transient
    public List<UUID> getDeptIds() {
        if (currentRoleId == null) {
            return List.of();
        }
        return userRoleDepts.stream()
            .map(UserRoleDept::getId)
            .filter(id -> id != null && currentRoleId.equals(id.getRoleId()))
            .map(id -> id.getDeptId())
            .distinct()
            .toList();
    }
}
