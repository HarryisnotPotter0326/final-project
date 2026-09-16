package com.neo_morpheus.template_backend.app.OperationLog;

import com.neo_morpheus.template_backend.app.Dept.DeptRepository;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dept;
import com.neo_morpheus.template_backend.app.OperationLog.Domain.Dto.OperationLogViewModal;
import com.neo_morpheus.template_backend.app.OperationLog.Domain.OperationLog;
import com.neo_morpheus.template_backend.app.Role.RoleRepository;
import com.neo_morpheus.template_backend.app.Role.Domain.Role;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import com.neo_morpheus.template_backend.app.User.Relation.UserRoleDeptRepository;
import com.neo_morpheus.template_backend.app.User.UserRepository;
import jakarta.transaction.Transactional;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;

@Service
public class OperationLogService {

    private final OperationLogRepository operationLogRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final DeptRepository deptRepository;
    private final UserRoleDeptRepository userRoleDeptRepository;

    public OperationLogService(
        OperationLogRepository operationLogRepository,
        UserRepository userRepository,
        RoleRepository roleRepository,
        DeptRepository deptRepository,
        UserRoleDeptRepository userRoleDeptRepository
    ) {
        this.operationLogRepository = operationLogRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.deptRepository = deptRepository;
        this.userRoleDeptRepository = userRoleDeptRepository;
    }

    @org.springframework.transaction.annotation.Transactional(propagation = Propagation.REQUIRES_NEW)
    public void save(OperationLog operationLog) {
        operationLogRepository.save(operationLog);
    }

    @Transactional
    public Page<OperationLogViewModal> list(
        UUID actorUserId,
        UUID actorRoleId,
        UUID deptId,
        String method,
        String path,
        String action,
        String targetType,
        UUID targetId,
        Boolean success,
        LocalDateTime dateFrom,
        LocalDateTime dateTo,
        Pageable pageable
    ) {
        Specification<OperationLog> spec = Specification.where(equal("actorUserId", actorUserId))
            .and(equal("actorRoleId", actorRoleId))
            .and(equal("targetDeptId", deptId))
            .and(equalStringIgnoreCase("httpMethod", method))
            .and(like("path", path))
            .and(equalStringIgnoreCase("action", action))
            .and(equalStringIgnoreCase("targetType", targetType))
            .and(equal("targetId", targetId))
            .and(equal("success", success))
            .and(greaterThanOrEqualTo("occurredAt", dateFrom))
            .and(lessThanOrEqualTo("occurredAt", dateTo));

        return operationLogRepository.findAll(spec, pageable)
            .map(this::toViewModal);
    }

    @Transactional
    public ActorSnapshot resolveActorSnapshot(UUID userId, UUID roleId) {
        User user = userId == null ? null : userRepository.findById(userId).orElse(null);
        Role role = roleId == null ? null : roleRepository.findById(roleId).orElse(null);
        List<UUID> deptIds = userId == null || roleId == null
            ? List.of()
            : userRoleDeptRepository.findDeptIdsByUserIdAndRoleId(userId, roleId);

        List<Dept> depts = deptIds.isEmpty()
            ? List.of()
            : deptRepository.findAllById(deptIds);
        Map<UUID, String> deptNames = depts.stream()
            .collect(java.util.stream.Collectors.toMap(Dept::getId, Dept::getName));
        List<Map<String, Object>> deptSnapshot = deptIds.stream()
            .map(id -> Map.<String, Object>of(
                "id", id.toString(),
                "name", Objects.toString(deptNames.get(id), "")
            ))
            .toList();

        return new ActorSnapshot(
            user == null ? null : user.getId(),
            user == null ? null : user.getName(),
            user == null ? null : user.getAccount(),
            role == null ? roleId : role.getId(),
            role == null ? null : role.getName(),
            deptIds,
            deptSnapshot
        );
    }

    private OperationLogViewModal toViewModal(OperationLog log) {
        return new OperationLogViewModal(
            log.getId(),
            log.getTraceId(),
            log.getOccurredAt(),
            log.getActorUserId(),
            log.getActorUserName(),
            log.getActorAccount(),
            log.getActorRoleId(),
            log.getActorRoleName(),
            log.getActorDeptIds(),
            log.getActorDeptSnapshot(),
            log.getTargetDeptId(),
            log.getHttpMethod(),
            log.getPath(),
            log.getQueryString(),
            log.getAction(),
            log.getModule(),
            log.getTargetType(),
            log.getTargetId(),
            log.getRequestHeaders(),
            log.getRequestBody(),
            log.getBodyOmittedReason(),
            log.getStatusCode(),
            log.getSuccess(),
            log.getErrorCode(),
            log.getErrorMessage(),
            log.getClientIp(),
            log.getUserAgent(),
            log.getLatencyMs()
        );
    }

    private <T> Specification<OperationLog> equal(String field, T value) {
        return (root, query, cb) -> value == null ? null : cb.equal(root.get(field), value);
    }

    private Specification<OperationLog> equalStringIgnoreCase(String field, String value) {
        return (root, query, cb) ->
            value == null || value.isBlank() ? null : cb.equal(cb.upper(root.get(field)), value.toUpperCase());
    }

    private Specification<OperationLog> like(String field, String value) {
        return (root, query, cb) ->
            value == null || value.isBlank() ? null : cb.like(cb.lower(root.get(field)), "%" + value.toLowerCase() + "%");
    }

    private Specification<OperationLog> greaterThanOrEqualTo(String field, LocalDateTime value) {
        return (root, query, cb) -> value == null ? null : cb.greaterThanOrEqualTo(root.get(field), value);
    }

    private Specification<OperationLog> lessThanOrEqualTo(String field, LocalDateTime value) {
        return (root, query, cb) -> value == null ? null : cb.lessThanOrEqualTo(root.get(field), value);
    }

    public record ActorSnapshot(
        UUID userId,
        String userName,
        String account,
        UUID roleId,
        String roleName,
        List<UUID> deptIds,
        List<Map<String, Object>> deptSnapshot
    ) {
    }
}
