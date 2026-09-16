package com.neo_morpheus.template_backend.app.Dept.Domain;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "dept_closure")
@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
public class DeptClosure {

    @EmbeddedId
    private DeptClosureId id;

    @Column(name = "depth", nullable = false)
    private Integer depth;
}
