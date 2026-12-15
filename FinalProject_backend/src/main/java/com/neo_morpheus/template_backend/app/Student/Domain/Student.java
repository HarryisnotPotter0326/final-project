package com.neo_morpheus.template_backend.app.Student.Domain;

import com.neo_morpheus.template_backend.common.BaseEntity;
import com.neo_morpheus.template_backend.domain.ContactAddress;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "student")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class Student extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "name", nullable = false, length = 25)
    private String name;

    @Column(name = "birth_date", nullable = false)
    private LocalDate birthDate;

    @Column(name = "school_id", columnDefinition = "uuid")
    private UUID schoolId;

    @Column(name = "grade_id", columnDefinition = "uuid")
    private UUID gradeId;
    @Column(name = "dept_id", nullable = false, columnDefinition = "uuid")
    private UUID deptId;

    @Column(name = "is_continuing", nullable = false)
    private Boolean continuing = true;

    @Column(name = "tuition_fee_version_id", columnDefinition = "uuid")
    private UUID tuitionFeeVersionId;

    @Column(name = "register_date")
    private LocalDate registerDate;

    @Column(name = "remaining_classes", precision = 10, scale = 2)
    private BigDecimal remainingClasses;

  
    @Column(name = "other_fee", precision = 10, scale = 2)
    private BigDecimal otherFee;

    @Column(name = "phone_number", length = 20)
    private String phoneNumber;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "address", columnDefinition = "jsonb")
    private ContactAddress address;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "contact_person_infos", columnDefinition = "jsonb")
    private List<ContactPersonInfo> contactPersonInfos;

    @Column(name = "comment")
    private String comment;
}
