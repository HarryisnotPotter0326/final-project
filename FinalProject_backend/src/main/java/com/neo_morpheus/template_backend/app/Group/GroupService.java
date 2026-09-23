package com.neo_morpheus.template_backend.app.Group;

import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupCreateModal;
import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupUpdateModal;
import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupViewModal;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.neo_morpheus.template_backend.app.Group.Domain.Group;
import com.neo_morpheus.template_backend.app.Group.Domain.Mapper.GroupMapper;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.domain.Status;

import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

@Service
public class GroupService {
    private final GroupRepository groupRepository;
    private final GroupMapper groupMapper;
    private final UuidRetryExecutor uuidRetryExecutor;

    public GroupService(
        GroupRepository groupRepository,
        GroupMapper groupMapper,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.groupRepository = groupRepository;
        this.groupMapper = groupMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public GroupViewModal create(GroupCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                Group group = groupMapper.toEntity(request);
                group.setId(id);
                Group saved = groupRepository.save(group);
                return groupMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("群組建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("群組建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("群組建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public GroupViewModal get(UUID id) {
        Group group = findOrThrow(id);
        return groupMapper.toViewModal(group);
    }

    @Transactional
    public Page<GroupViewModal> list(Pageable pageable) {
        return groupRepository.findAll(pageable)
            .map(groupMapper::toViewModal);
    }

    @Transactional
    public List<SelectionView> listSelections() {
        return groupRepository.findSelections(Status.active);
    }

    @Transactional
    public GroupViewModal update(UUID id, GroupUpdateModal request) {
        try {
            Group group = findOrThrow(id);
            groupMapper.updateEntity(request, group);
            Group saved = groupRepository.save(group);
            return groupMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("群組更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("群組更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("群組更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Group group = findOrThrow(id);
        groupRepository.delete(group);
    }

    private Group findOrThrow(UUID groupId) {
        return groupRepository.findById(groupId)
            .orElseThrow(() -> new EntityNotFoundException("找不到群組，id=" + groupId));
    }
}
