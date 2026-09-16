package com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain;

import com.neo_morpheus.template_backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "numbers_of_week")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class NumbersOfWeek extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "comment")
    private String comment;

    @Column(name = "value", nullable = false, length = 255)
    private String value;
}
