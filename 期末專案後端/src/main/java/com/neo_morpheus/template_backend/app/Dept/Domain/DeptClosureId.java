package com.neo_morpheus.template_backend.app.Dept.Domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Embeddable
@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
@EqualsAndHashCode
public class DeptClosureId implements Serializable {

    @Column(name = "ancestor_id", nullable = false, columnDefinition = "uuid")
    private UUID ancestorId;

    @Column(name = "descendant_id", nullable = false, columnDefinition = "uuid")
    private UUID descendantId;
}
