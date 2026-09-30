package com.neo_morpheus.template_backend.app.Bill.Domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "bill_department_notification")
@Getter
@Setter
public class BillDepartmentNotification {
    @Id private UUID id;
    @Column(name = "bill_id", nullable = false) private UUID billId;
    @Column(name = "student_id", nullable = false) private UUID studentId;
    @Column(name = "dept_id", nullable = false) private UUID deptId;
    @Column(name = "sent_at", nullable = false) private LocalDateTime sentAt;
    @Column(name = "sent_by", nullable = false) private UUID sentBy;
    @Column(name = "status", nullable = false) private String status;
    @Column(name = "content", nullable = false) private String content;
}
