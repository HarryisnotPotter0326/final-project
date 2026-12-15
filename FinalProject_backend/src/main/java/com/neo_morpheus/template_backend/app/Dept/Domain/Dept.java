package com.neo_morpheus.template_backend.app.Dept.Domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

import com.neo_morpheus.template_backend.common.BaseEntity;
import com.neo_morpheus.template_backend.domain.Status;

@Entity
@Table(name = "dept")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class Dept extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "status", nullable = false, columnDefinition = "status_active_inactive")
    private Status status;

    @Column(name = "comment")
    private String comment;
}
