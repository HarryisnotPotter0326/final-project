package com.neo_morpheus.template_backend.app.User.Domain.Relation;

import com.neo_morpheus.template_backend.app.Dept.Domain.Dept;
import com.neo_morpheus.template_backend.app.Role.Domain.Role;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "user_role_dept")
@NoArgsConstructor
@Getter
@Setter
public class UserRoleDept {

    @EmbeddedId
    private UserRoleDeptId id;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false, insertable = false, updatable = false)
    private User user;

    @ManyToOne
    @JoinColumn(name = "role_id", nullable = false, insertable = false, updatable = false)
    private Role role;

    @ManyToOne
    @JoinColumn(name = "dept_id", nullable = false, insertable = false, updatable = false)
    private Dept dept;

    public UserRoleDept(UserRoleDeptId id) {
        this.id = id;
    }
}
