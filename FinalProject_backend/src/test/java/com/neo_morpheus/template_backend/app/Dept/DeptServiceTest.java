package com.neo_morpheus.template_backend.app.Dept;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Dept.Domain.Dept;
import com.neo_morpheus.template_backend.app.Dept.Domain.DeptClosure;
import com.neo_morpheus.template_backend.app.Dept.Domain.DeptClosureId;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptCreateModal;
import com.neo_morpheus.template_backend.app.Dept.Domain.Mapper.DeptMapper;
import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import com.neo_morpheus.template_backend.app.User.UserRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeService;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.domain.Status;
import java.util.Optional;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class DeptServiceTest {
    @Mock private DeptRepository deptRepository;
    @Mock private DeptClosureRepository deptClosureRepository;
    @Mock private UserRepository userRepository;
    @Mock private DeptMapper deptMapper;
    @Mock private DeptScopeService deptScopeService;

    private DeptService service;

    @BeforeEach
    void setUp() {
        service = new DeptService(
            deptRepository,
            deptClosureRepository,
            userRepository,
            deptMapper,
            new UuidRetryExecutor(),
            deptScopeService
        );
    }

    @Test
    void createRejectsMissingParentBeforeSaving() {
        DeptCreateModal request = new DeptCreateModal(null, "新分部", Status.active, null);

        IllegalArgumentException error = assertThrows(IllegalArgumentException.class, () -> service.create(request));

        assertEquals("建立分部時必須指定上層分部。", error.getMessage());
        verify(deptRepository, never()).save(any());
    }

    @Test
    void createRejectsParentOutsideManageableScopeBeforeSaving() {
        UUID parentId = UUID.randomUUID();
        Dept parent = new Dept();
        parent.setId(parentId);
        when(deptRepository.findById(parentId)).thenReturn(Optional.of(parent));
        when(deptScopeService.resolveDeptIdsForCurrentUserRole()).thenReturn(Set.of());
        DeptCreateModal request = new DeptCreateModal(parentId, "新分部", Status.active, null);

        SecurityException error = assertThrows(SecurityException.class, () -> service.create(request));

        assertEquals("無權在指定的上層分部下建立分部。", error.getMessage());
        verify(deptRepository, never()).save(any());
    }

    @Test
    void createConnectsNewDepartmentToEveryParentAncestor() {
        UUID rootId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();
        Dept parent = new Dept();
        parent.setId(parentId);
        when(deptRepository.findById(parentId)).thenReturn(Optional.of(parent));
        when(deptScopeService.resolveDeptIdsForCurrentUserRole()).thenReturn(Set.of(parentId));
        when(deptMapper.toEntity(any())).thenAnswer(invocation -> {
            Dept dept = new Dept();
            dept.setName("新分部");
            dept.setStatus(Status.active);
            dept.setCreatedBy(UUID.randomUUID());
            return dept;
        });
        when(deptRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findAllById(any())).thenReturn(List.of());
        when(deptClosureRepository.findByIdDescendantId(parentId)).thenReturn(List.of(
            new DeptClosure(new DeptClosureId(parentId, parentId), 0),
            new DeptClosure(new DeptClosureId(rootId, parentId), 1)
        ));
        DeptCreateModal request = new DeptCreateModal(parentId, "新分部", Status.active, null);

        service.create(request);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<DeptClosure>> closures = ArgumentCaptor.forClass(List.class);
        verify(deptClosureRepository).saveAll(closures.capture());
        assertEquals(3, closures.getValue().size());
        assertEquals(Set.of(rootId, parentId), closures.getValue().stream()
            .filter(closure -> closure.getDepth() > 0)
            .map(closure -> closure.getId().getAncestorId())
            .collect(java.util.stream.Collectors.toSet()));
    }
}
