package com.neo_morpheus.template_backend.app.Dept;

import com.neo_morpheus.template_backend.app.Dept.Domain.Dept;
import com.neo_morpheus.template_backend.app.Dept.Domain.DeptClosure;
import com.neo_morpheus.template_backend.app.Dept.Domain.DeptClosureId;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptCreateModal;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptUpdateModal;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptViewModal;
import com.neo_morpheus.template_backend.app.Dept.Domain.Mapper.DeptMapper;
import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import com.neo_morpheus.template_backend.app.User.UserRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeService;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.domain.Status;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class DeptService {

    private final DeptRepository deptRepository;
    private final DeptClosureRepository deptClosureRepository;
    private final UserRepository userRepository;
    private final DeptMapper deptMapper;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final DeptScopeService deptScopeService;

    public DeptService(
        DeptRepository deptRepository,
        DeptClosureRepository deptClosureRepository,
        UserRepository userRepository,
        DeptMapper deptMapper,
        UuidRetryExecutor uuidRetryExecutor,
        DeptScopeService deptScopeService
    ) {
        this.deptRepository = deptRepository;
        this.deptClosureRepository = deptClosureRepository;
        this.userRepository = userRepository;
        this.deptMapper = deptMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.deptScopeService = deptScopeService;
    }

    @Transactional
    public DeptViewModal create(DeptCreateModal request) {
        validateManageableParent(request.parentId());
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                Dept dept = deptMapper.toEntity(request);
                dept.setId(id);
                if (dept.getStatus() == null) {
                    dept.setStatus(Status.active);
                }
                Dept saved = deptRepository.save(dept);
                createClosure(saved.getId(), request.parentId());
                return toViewModal(saved, findUserNameMap(List.of(saved)));
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("部門建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("部門建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (SecurityException | EntityNotFoundException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("部門建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public DeptViewModal get(UUID id) {
        Dept dept = findOrThrow(id);
        return toViewModal(dept, findUserNameMap(List.of(dept)));
    }

    @Transactional
    public Page<DeptViewModal> list(String name, Pageable pageable) {
        Set<UUID> scopedDeptIds = deptScopeService.resolveDeptIdsForCurrentUserRole();
        Specification<Dept> spec = Specification.where(SpecUtils.<Dept>like("name", name))
            .and(SpecUtils.in("id", scopedDeptIds));

        Page<Dept> page = deptRepository.findAll(spec, pageable);
        Map<UUID, String> userNameMap = findUserNameMap(page.getContent());
        return page.map(dept -> toViewModal(dept, userNameMap));
    }

    @Transactional
    public List<com.neo_morpheus.template_backend.common.SelectionView> listSelections() {
        return deptRepository.findSelections(Status.active);
    }

    @Transactional
    public DeptViewModal update(UUID id, DeptUpdateModal request) {
        try {
            Dept dept = findOrThrow(id);
            deptMapper.updateEntity(request, dept);
            Dept saved = deptRepository.save(dept);
            return toViewModal(saved, findUserNameMap(List.of(saved)));
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("部門更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("部門更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("部門更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Dept dept = findOrThrow(id);
        deptRepository.delete(dept);
    }

    private Dept findOrThrow(UUID id) {
        return deptRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到部門，id=" + id));
    }

    private Map<UUID, String> findUserNameMap(List<Dept> depts) {
        Set<UUID> userIds = new LinkedHashSet<>();
        for (Dept dept : depts) {
            if (dept.getCreatedBy() != null) {
                userIds.add(dept.getCreatedBy());
            }
            if (dept.getUpdatedBy() != null) {
                userIds.add(dept.getUpdatedBy());
            }
        }

        if (userIds.isEmpty()) {
            return Map.of();
        }

        return userRepository.findAllById(userIds).stream()
            .collect(java.util.stream.Collectors.toMap(User::getId, User::getName, (left, right) -> left));
    }

    private DeptViewModal toViewModal(Dept dept, Map<UUID, String> userNameMap) {
        return new DeptViewModal(
            dept.getId(),
            dept.getName(),
            dept.getStatus(),
            dept.getComment(),
            dept.getCreatedAt(),
            userNameMap.get(dept.getCreatedBy()),
            dept.getUpdatedAt(),
            userNameMap.get(dept.getUpdatedBy())
        );
    }

    private void createClosure(UUID deptId, UUID parentId) {
        List<DeptClosure> closures = new ArrayList<>();
        closures.add(new DeptClosure(new DeptClosureId(deptId, deptId), 0));

        if (parentId != null) {
            findOrThrow(parentId);
            List<DeptClosure> ancestors = deptClosureRepository.findByIdDescendantId(parentId);
            for (DeptClosure ancestor : ancestors) {
                int depth = ancestor.getDepth() + 1;
                DeptClosureId closureId = new DeptClosureId(
                    ancestor.getId().getAncestorId(),
                    deptId
                );
                closures.add(new DeptClosure(closureId, depth));
            }
        }

        deptClosureRepository.saveAll(closures);
    }

    private void validateManageableParent(UUID parentId) {
        if (parentId == null) {
            throw new IllegalArgumentException("建立分部時必須指定上層分部。");
        }
        findOrThrow(parentId);
        if (!deptScopeService.resolveDeptIdsForCurrentUserRole().contains(parentId)) {
            throw new SecurityException("無權在指定的上層分部下建立分部。");
        }
    }
}
