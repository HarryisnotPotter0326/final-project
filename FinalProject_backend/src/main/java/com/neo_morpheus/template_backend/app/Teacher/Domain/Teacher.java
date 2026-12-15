package com.neo_morpheus.template_backend.app.Teacher.Domain;

import com.neo_morpheus.template_backend.common.BaseEntity;
import com.neo_morpheus.template_backend.domain.ContactAddress;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "teacher")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class Teacher extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "formal", length = 10)
    private String formal;

    @Column(name = "teacher_level_id", columnDefinition = "uuid")
    private UUID teacherLevelId;

    @Column(name = "national_id", nullable = false, length = 50)
    private String nationalId;

    @Column(name = "bank_code", length = 50)
    private String bankCode;

    @Column(name = "bank_account", length = 100)
    private String bankAccount;

    @Column(name = "phone", length = 50)
    private String phone;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "contact_address", columnDefinition = "jsonb")
    private ContactAddress contactAddress;

    @Column(name = "hire_date")
    private LocalDate hireDate;

    @Column(name = "training_date")
    private LocalDate trainingDate;

    @Column(name = "email", length = 255)
    private String email;

    @Column(name = "meal_fee", precision = 10, scale = 2)
    private BigDecimal mealFee;

    @Column(name = "comment")
    private String comment;
}
