package com.neo_morpheus.template_backend.app.User;

import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserCreateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserListViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserResetPasswordModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserUpdateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Mapper.UserMapper;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.UserRoleDept;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.UserRoleDeptId;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserCurrentRoleViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserDeptAssignModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserDeptIdsViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserDeptUpdateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleAssignModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleIdsViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleSwitchModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleUpdateModal;
import com.neo_morpheus.template_backend.app.User.Relation.UserRoleDeptRepository;
import com.neo_morpheus.template_backend.app.Role.RoleRepository;
import com.neo_morpheus.template_backend.app.Role.Domain.Role;
import com.neo_morpheus.template_backend.app.Dept.DeptRepository;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dept;
import com.neo_morpheus.template_backend.app.Permission.Domain.Permission;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeService;
import com.neo_morpheus.template_backend.common.BusinessException;
import com.neo_morpheus.template_backend.common.ErrorCode;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.domain.UserStatus;
import com.neo_morpheus.template_backend.utils.PasswordHasher;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import com.neo_morpheus.template_backend.utils.SpecUtils;

import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;

@Service
public class UserService {
    private final UserRoleDeptRepository userRoleDeptRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final DeptRepository deptRepository;

    private final UuidRetryExecutor uuidRetryExecutor;
    private final UserMapper userMapper;
    private final DeptScopeService deptScopeService;
    private final PasswordHasher passwordHasher;

    public UserService(
        UserRepository userRepository,
        UserMapper userMapper,
        UserRoleDeptRepository userRoleDeptRepository,
        RoleRepository roleRepository,
        DeptRepository deptRepository,
        UuidRetryExecutor uuidRetryExecutor,
        DeptScopeService deptScopeService,
        PasswordHasher passwordHasher
    ) {
        this.userRepository = userRepository;
        this.userMapper = userMapper;
        this.userRoleDeptRepository = userRoleDeptRepository;
        this.roleRepository = roleRepository;
        this.deptRepository = deptRepository;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.deptScopeService = deptScopeService;
        this.passwordHasher = passwordHasher;
    }

    @Transactional
    public UserViewModal create(UserCreateModal request) {
        try {
            ensureRoleExists(request.roleId());
            ensureDeptsExist(request.deptIds());
            // UC-07 4b：帳號重複屬於使用者輸入衝突，回 409「帳號已存在。」而不是 500（Q-23）
            if (userRepository.existsByAccount(request.account())) {
                throw duplicateAccount();
            }

            return uuidRetryExecutor.executeWithUuid(id -> {
                User user = userMapper.toEntity(request);
                user.setId(id);
                user.setPassword(passwordHasher.hash(request.password()));
                user.setCurrentRoleId(request.roleId());

                // 綁定角色與部門；立即 flush，唯一鍵錯誤才會在此拋出並換成規格之訊息，
                // 而不是在交易提交時以原始 SQL 錯誤回給畫面（DEF-08）
                User saved = userRepository.saveAndFlush(user);
                userRoleDeptRepository.saveAllAndFlush(request.deptIds().stream()
                    .map(deptId -> new UserRoleDept(new UserRoleDeptId(id, request.roleId(), deptId)))
                    .toList()
                );

                return userMapper.toViewModal(saved, request.deptIds());
            });
        } catch (DataIntegrityViolationException ex) {
            // 兩個請求同時以相同帳號建立時，事前檢查都會通過，由帳號唯一索引擋下其中之一
            if (isDuplicateAccount(ex)) {
                throw duplicateAccount();
            }
            throw new DataIntegrityViolationException("使用者建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("使用者建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException
                 | BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("使用者建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public UserViewModal get(UUID id) {
        User user = findOrThrow(id);
        return userMapper.toViewModal(user);
    }

    @Transactional
    public Page<UserListViewModal> list(
        String name, 
        UserStatus status, 
        String account, 
        LocalDateTime createdAt, 
        String roleName,
        String deptName,
        LocalDateTime lastLoginAt,
        Pageable pageable
    ) {           
        Set<UUID> scopedDeptIds = deptScopeService.resolveDeptIdsForCurrentUserRole();
        Specification<User> spec = Specification.where(SpecUtils.<User>like("name", name))
            .and(SpecUtils.equal("status", status))
            .and(SpecUtils.like("account", account))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt))
            .and(SpecUtils.likeNested("userRoleDepts.role.name", roleName))
            .and(SpecUtils.likeNested("userRoleDepts.dept.name", deptName))
            .and(SpecUtils.greaterThanOrEqualTo("lastLoginAt", lastLoginAt))
            .and(SpecUtils.in("userRoleDepts.dept.id", scopedDeptIds));

        Page<User> page = userRepository.findAll(spec, pageable);
        List<User> users = page.getContent();

        List<UUID> userIds = users.stream()
            .map(User::getId)
            .toList();

        List<UserRoleDept> userRoleDepts = userIds.isEmpty()
            ? List.of()
            : userRoleDeptRepository.findByUserIdInWithRoleAndDept(userIds);

        return page.map(user -> {
            UUID currentRoleId = user.getCurrentRoleId();
            String currentRoleName = findRoleName(user.getId(), currentRoleId, userRoleDepts);
            List<String> deptNameList = buildDeptNameList(
                user.getId(),
                currentRoleId,
                userRoleDepts
            );
            return userMapper.toListViewModal(user, currentRoleName, deptNameList);
        });
    }

    @Transactional
    public List<SelectionView> listSelections() {
        return userRepository.findSelections(UserStatus.active);
    }

    @Transactional
    public UserViewModal update(UUID id, UserUpdateModal request) {
        try {
            User user = findOrThrow(id);
            ensureRoleExists(request.roleId());
            ensureDeptsExist(request.deptIds());
            String storedPassword = user.getPassword();
            userMapper.updateEntity(request, user);
            user.setPassword(resolveUpdatedPassword(request.password(), storedPassword));
            user.setCurrentRoleId(request.roleId());
            User saved = userRepository.saveAndFlush(user);
            // 先把舊關聯刪除寫入資料庫，再重建；否則相同主鍵之關聯在同一個持久化內容中先刪後合併，修改會失敗
            userRoleDeptRepository.deleteByIdUserId(id);
            userRoleDeptRepository.flush();
            userRoleDeptRepository.saveAllAndFlush(request.deptIds().stream()
                .map(deptId -> new UserRoleDept(new UserRoleDeptId(id, request.roleId(), deptId)))
                .toList()
            );
            return userMapper.toViewModal(saved, request.deptIds());
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("使用者更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("使用者更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("使用者更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        User user = findOrThrow(id);
        userRepository.delete(user);
    }

    @Transactional
    public void resetPassword(UserResetPasswordModal request) {
        
        UUID id = SecurityContextUtil.getUserId();
        User user = findOrThrow(id);

        if (!passwordHasher.matches(request.oldPassword(), user.getPassword())) {
            throw new BadCredentialsException("舊密碼不正確。");
        }

        user.setPassword(passwordHasher.hash(request.newPassword()));
        userRepository.save(user);
    }

    // 查看與修改 API 不回傳密碼雜湊；修改時密碼留空代表不變更，有輸入才重新雜湊
    private String resolveUpdatedPassword(String requestedPassword, String storedPassword) {
        if (requestedPassword == null || requestedPassword.isBlank()) {
            return storedPassword;
        }
        return passwordHasher.hash(requestedPassword);
    }

    private static final String UNIQUE_ACCOUNT_INDEX = "uk_user_account_active";

    private static BusinessException duplicateAccount() {
        return new BusinessException(ErrorCode.CONFLICT, "帳號已存在。");
    }

    private static boolean isDuplicateAccount(DataIntegrityViolationException ex) {
        for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
            String message = cause.getMessage();
            if (message != null && message.contains(UNIQUE_ACCOUNT_INDEX)) {
                return true;
            }
        }
        return false;
    }

    @Transactional
    public UserRoleIdsViewModal listUserRoles(UUID userId) {
        findOrThrow(userId);
        return userMapper.toUserRoleIdsViewModal(listUserRoleIds(userId));
    }

    @Transactional
    public UserCurrentRoleViewModal switchCurrentRole(UserRoleSwitchModal request) {
        UUID roleId = request.roleId();
        UUID userId = SecurityContextUtil.getUserId();
        User user = findOrThrow(userId);
        if (userRoleDeptRepository.findByIdUserIdAndIdRoleId(userId, roleId).isEmpty()) {
            throw new EntityNotFoundException("找不到使用者角色關聯。userId=" + userId + ", roleId=" + roleId);
        }
        user.setCurrentRoleId(roleId);
        userRepository.save(user);
        return userMapper.toCurrentRoleViewModal(roleId);
    }

    @Transactional
    public UUID getCurrentRoleId(UUID userId) {
        User user = findOrThrow(userId);
        return user.getCurrentRoleId();
    }

    @Transactional
    public UserCurrentRoleViewModal getCurrentRole(UUID userId) {
        return userMapper.toCurrentRoleViewModal(getCurrentRoleId(userId));
    }

    @Transactional
    public List<UUID> listRolePermissionIds(UUID roleId) {
        Role role = roleRepository.findByIdWithGroupPermissions(roleId)
            .orElseThrow(() -> new EntityNotFoundException("找不到角色，id=" + roleId));
        return role.getGroup().getPermissions().stream()
            .map(Permission::getId)
            .distinct()
            .toList();
    }

    @Transactional
    public UserDeptIdsViewModal listUserDepts(UUID userId) {
        findOrThrow(userId);
        return userMapper.toUserDeptIdsViewModal(listUserDeptIds(userId));
    }

    @Transactional
    public UserRoleIdsViewModal addUserRole(UUID userId, UserRoleAssignModal request) {
        UUID roleId = request.roleId();
        List<UUID> deptIds = request.deptIds();
        findOrThrow(userId);
        ensureRoleExists(roleId);
        ensureDeptsExist(deptIds);
        Set<UserRoleDeptId> existing = existingPairs(userId);
        Set<UserRoleDeptId> toAdd = new HashSet<>();
        for (UUID deptId : new HashSet<>(deptIds)) {
            UserRoleDeptId id = new UserRoleDeptId(userId, roleId, deptId);
            if (!existing.contains(id)) {
                toAdd.add(id);
            }
        }
        toAdd.forEach(id -> userRoleDeptRepository.save(new UserRoleDept(id)));
        return userMapper.toUserRoleIdsViewModal(listUserRoleIds(userId));
    }

    @Transactional
    public UserDeptIdsViewModal addUserDept(UUID userId, UserDeptAssignModal request) {
        UUID deptId = request.deptId();
        List<UUID> roleIds = request.roleIds();
        findOrThrow(userId);
        ensureDeptExists(deptId);
        ensureRolesExist(roleIds);
        Set<UserRoleDeptId> existing = existingPairs(userId);
        Set<UserRoleDeptId> toAdd = new HashSet<>();
        for (UUID roleId : new HashSet<>(roleIds)) {
            UserRoleDeptId id = new UserRoleDeptId(userId, roleId, deptId);
            if (!existing.contains(id)) {
                toAdd.add(id);
            }
        }
        toAdd.forEach(id -> userRoleDeptRepository.save(new UserRoleDept(id)));
        return userMapper.toUserDeptIdsViewModal(listUserDeptIds(userId));
    }

    @Transactional
    public UserRoleIdsViewModal updateUserRole(UUID userId, UUID roleId, UserRoleUpdateModal request) {
        findOrThrow(userId);
        ensureRoleExists(roleId);
        ensureDeptsExist(request.deptIds());
        userRoleDeptRepository.deleteByIdUserIdAndIdRoleId(userId, roleId);
        Set<UserRoleDeptId> ids = new HashSet<>();
        for (UUID deptId : new HashSet<>(request.deptIds())) {
            ids.add(new UserRoleDeptId(userId, roleId, deptId));
        }
        ids.forEach(id -> userRoleDeptRepository.save(new UserRoleDept(id)));
        return userMapper.toUserRoleIdsViewModal(listUserRoleIds(userId));
    }

    @Transactional
    public UserDeptIdsViewModal updateUserDept(UUID userId, UUID deptId, UserDeptUpdateModal request) {
        findOrThrow(userId);
        ensureDeptExists(deptId);
        ensureRolesExist(request.roleIds());
        userRoleDeptRepository.deleteByIdUserIdAndIdDeptId(userId, deptId);
        Set<UserRoleDeptId> ids = new HashSet<>();
        for (UUID roleId : new HashSet<>(request.roleIds())) {
            ids.add(new UserRoleDeptId(userId, roleId, deptId));
        }
        ids.forEach(id -> userRoleDeptRepository.save(new UserRoleDept(id)));
        return userMapper.toUserDeptIdsViewModal(listUserDeptIds(userId));
    }

    @Transactional
    public UserRoleIdsViewModal removeUserRole(UUID userId, UUID roleId, UserRoleUpdateModal request) {
        List<UUID> deptIds = request.deptIds();
        findOrThrow(userId);
        ensureRoleExists(roleId);
        ensureDeptsExist(deptIds);
        for (UUID deptId : new HashSet<>(deptIds)) {
            userRoleDeptRepository.deleteById(new UserRoleDeptId(userId, roleId, deptId));
        }
        return userMapper.toUserRoleIdsViewModal(listUserRoleIds(userId));
    }

    @Transactional
    public UserDeptIdsViewModal removeUserDept(UUID userId, UUID deptId, UserDeptUpdateModal request) {
        List<UUID> roleIds = request.roleIds();
        findOrThrow(userId);
        ensureDeptExists(deptId);
        ensureRolesExist(roleIds);
        for (UUID roleId : new HashSet<>(roleIds)) {
            userRoleDeptRepository.deleteById(new UserRoleDeptId(userId, roleId, deptId));
        }
        return userMapper.toUserDeptIdsViewModal(listUserDeptIds(userId));
    }

    private List<UUID> listUserRoleIds(UUID userId) {
        return userRoleDeptRepository.findByIdUserId(userId).stream()
            .map(UserRoleDept::getId)
            .map(UserRoleDeptId::getRoleId)
            .distinct()
            .toList();
    }

    private List<UUID> listUserDeptIds(UUID userId) {
        return userRoleDeptRepository.findByIdUserId(userId).stream()
            .map(UserRoleDept::getId)
            .map(UserRoleDeptId::getDeptId)
            .distinct()
            .toList();
    }

    private User findOrThrow(UUID id) {
        return userRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到使用者，id=" + id));
    }

    private Set<UserRoleDeptId> existingPairs(UUID userId) {
        return userRoleDeptRepository.findByIdUserId(userId).stream()
            .map(UserRoleDept::getId)
            .collect(java.util.stream.Collectors.toSet());
    }

    private void ensureRoleExists(UUID roleId) {
        if (!roleRepository.existsById(roleId)) {
            throw new EntityNotFoundException("找不到角色，id=" + roleId);
        }
    }

    private void ensureDeptExists(UUID deptId) {
        if (!deptRepository.existsById(deptId)) {
            throw new EntityNotFoundException("找不到部門，id=" + deptId);
        }
    }

    private void ensureRolesExist(List<UUID> roleIds) {
        Set<UUID> uniqueIds = new HashSet<>(roleIds);
        if (uniqueIds.isEmpty()) {
            return;
        }
        Set<UUID> found = roleRepository.findAllById(uniqueIds).stream()
            .map(Role::getId)
            .collect(java.util.stream.Collectors.toSet());
        if (found.size() != uniqueIds.size()) {
            Set<UUID> missing = new HashSet<>(uniqueIds);
            missing.removeAll(found);
            throw new EntityNotFoundException("找不到角色，ids=" + missing);
        }
    }

    private void ensureDeptsExist(List<UUID> deptIds) {
        Set<UUID> uniqueIds = new HashSet<>(deptIds);
        if (uniqueIds.isEmpty()) {
            return;
        }
        Set<UUID> found = deptRepository.findAllById(uniqueIds).stream()
            .map(Dept::getId)
            .collect(java.util.stream.Collectors.toSet());
        if (found.size() != uniqueIds.size()) {
            Set<UUID> missing = new HashSet<>(uniqueIds);
            missing.removeAll(found);
            throw new EntityNotFoundException("找不到部門，ids=" + missing);
        }
    }

    private List<String> buildDeptNameList(
        UUID userId,
        UUID roleId,
        List<UserRoleDept> userRoleDepts
    ) {
        if (roleId == null || userRoleDepts.isEmpty()) {
            return List.of();
        }

        Set<String> names = new LinkedHashSet<>();
        for (UserRoleDept userRoleDept : userRoleDepts) {
            UserRoleDeptId id = userRoleDept.getId();
            if (id.getUserId().equals(userId) && id.getRoleId().equals(roleId)) {
                Dept dept = userRoleDept.getDept();
                if (dept != null) {
                    names.add(dept.getName());
                }
            }
        }
        return List.copyOf(names);
    }

    private String findRoleName(UUID userId, UUID roleId, List<UserRoleDept> userRoleDepts) {
        if (roleId == null || userRoleDepts.isEmpty()) {
            return null;
        }
        for (UserRoleDept userRoleDept : userRoleDepts) {
            UserRoleDeptId id = userRoleDept.getId();
            if (id.getUserId().equals(userId) && id.getRoleId().equals(roleId)) {
                Role role = userRoleDept.getRole();
                if (role != null) {
                    return role.getName();
                }
            }
        }
        return null;
    }
}
