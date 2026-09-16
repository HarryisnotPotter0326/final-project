package com.neo_morpheus.template_backend.app.Curriculum.Domain;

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
@Table(name = "curriculum_member")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class CurriculumMember extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "role", nullable = false, length = 20)
    private String role;

    @Column(name = "curriculum_id", nullable = false, columnDefinition = "uuid")
    private UUID curriculumId;

    @Column(name = "person_id", nullable = false, columnDefinition = "uuid")
    private UUID personId;

    @Column(name = "grade_id", columnDefinition = "uuid")
    private UUID gradeId;
}
