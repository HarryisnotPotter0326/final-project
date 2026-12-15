package com.neo_morpheus.template_backend.app.OperationLog.Domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "operation_log")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class OperationLog {

    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uuid")
    private UUID id;

    @Column(name = "trace_id", length = 64)
    private String traceId;

    @Column(name = "occurred_at", nullable = false)
    private LocalDateTime occurredAt;

    @Column(name = "actor_user_id", columnDefinition = "uuid")
    private UUID actorUserId;

    @Column(name = "actor_user_name")
    private String actorUserName;

    @Column(name = "actor_account")
    private String actorAccount;

    @Column(name = "actor_role_id", columnDefinition = "uuid")
    private UUID actorRoleId;

    @Column(name = "actor_role_name")
    private String actorRoleName;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "actor_dept_ids", nullable = false, columnDefinition = "jsonb")
    private List<UUID> actorDeptIds = List.of();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "actor_dept_snapshot", nullable = false, columnDefinition = "jsonb")
    private List<Map<String, Object>> actorDeptSnapshot = List.of();

    @Column(name = "target_dept_id", columnDefinition = "uuid")
    private UUID targetDeptId;

    @Column(name = "http_method", nullable = false, length = 10)
    private String httpMethod;

    @Column(name = "path", nullable = false, length = 500)
    private String path;

    @Column(name = "query_string")
    private String queryString;

    @Column(name = "action", nullable = false, length = 50)
    private String action;

    @Column(name = "module", length = 100)
    private String module;

    @Column(name = "target_type", length = 100)
    private String targetType;

    @Column(name = "target_id", columnDefinition = "uuid")
    private UUID targetId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "request_headers", columnDefinition = "jsonb")
    private Map<String, Object> requestHeaders;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "request_body", columnDefinition = "jsonb")
    private Object requestBody;

    @Column(name = "body_omitted_reason", length = 100)
    private String bodyOmittedReason;

    @Column(name = "status_code")
    private Integer statusCode;

    @Column(name = "success", nullable = false)
    private Boolean success;

    @Column(name = "error_code", length = 100)
    private String errorCode;

    @Column(name = "error_message")
    private String errorMessage;

    @Column(name = "client_ip", length = 64)
    private String clientIp;

    @Column(name = "user_agent")
    private String userAgent;

    @Column(name = "latency_ms")
    private Integer latencyMs;
}
