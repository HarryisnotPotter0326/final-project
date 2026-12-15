package com.neo_morpheus.template_backend.app.FrontendRouteAccess.Domain;

import com.neo_morpheus.template_backend.common.BaseEntity;
import com.neo_morpheus.template_backend.domain.Status;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.Map;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "frontend_route_access_rule")
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class FrontendRouteAccessRule extends BaseEntity {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "dept_id", columnDefinition = "uuid")
    private UUID deptId;

    @Column(name = "role_id", columnDefinition = "uuid")
    private UUID roleId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "config", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> config;

    @Column(name = "priority", nullable = false)
    private Integer priority;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "status", nullable = false, columnDefinition = "status_active_inactive")
    private Status status;
}
