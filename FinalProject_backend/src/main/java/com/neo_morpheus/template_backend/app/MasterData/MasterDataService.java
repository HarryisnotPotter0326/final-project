package com.neo_morpheus.template_backend.app.MasterData;

import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataCreateModal;
import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataUpdateModal;
import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataViewModal;
import com.neo_morpheus.template_backend.app.MasterData.Domain.Mapper.MasterDataMapper;
import com.neo_morpheus.template_backend.app.MasterData.Domain.MasterData;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class MasterDataService {

    private final MasterDataRepository masterDataRepository;
    private final MasterDataMapper masterDataMapper;
    private final UuidRetryExecutor uuidRetryExecutor;

    public MasterDataService(
        MasterDataRepository masterDataRepository,
        MasterDataMapper masterDataMapper,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.masterDataRepository = masterDataRepository;
        this.masterDataMapper = masterDataMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public MasterDataViewModal create(MasterDataCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                ensureNameUniqueOnCreate(request.name());
                MasterData masterData = masterDataMapper.toEntity(request);
                masterData.setId(id);
                MasterData saved = saveMasterData(masterData);
                return masterDataMapper.toViewModal(saved);
            });
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("Master data 建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("Master data 建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("Master data 建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public MasterDataViewModal get(UUID id) {
        MasterData masterData = findOrThrow(id);
        return masterDataMapper.toViewModal(masterData);
    }

    @Transactional
    public Page<MasterDataViewModal> list(
        String name,
        String value,
        String description,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<MasterData> spec = Specification.where(SpecUtils.<MasterData>like("name", name))
            .and(SpecUtils.like("value", value))
            .and(SpecUtils.like("description", description))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt));

        return masterDataRepository.findAll(spec, pageable)
            .map(masterDataMapper::toViewModal);
    }

    @Transactional
    public List<SelectionView> listSelections() {
        return masterDataRepository.findSelections();
    }

    @Transactional
    public MasterDataViewModal update(UUID id, MasterDataUpdateModal request) {
        try {
            MasterData masterData = findOrThrow(id);
            ensureNameUniqueOnUpdate(request.name(), id);
            masterDataMapper.updateEntity(request, masterData);
            MasterData saved = saveMasterData(masterData);
            return masterDataMapper.toViewModal(saved);
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("Master data 更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("Master data 更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("Master data 更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        MasterData masterData = findOrThrow(id);
        masterDataRepository.delete(masterData);
    }

    private MasterData findOrThrow(UUID id) {
        return masterDataRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到 Master data，id=" + id));
    }

    private void ensureNameUniqueOnCreate(String name) {
        if (masterDataRepository.existsByName(name)) {
            throw new IllegalArgumentException("名稱已存在");
        }
    }

    private void ensureNameUniqueOnUpdate(String name, UUID id) {
        if (masterDataRepository.existsByNameAndIdNot(name, id)) {
            throw new IllegalArgumentException("名稱已存在");
        }
    }

    private MasterData saveMasterData(MasterData masterData) {
        try {
            return masterDataRepository.save(masterData);
        } catch (DataIntegrityViolationException ex) {
            if (isNameUniqueConstraintViolation(ex)) {
                throw new IllegalArgumentException("名稱已存在");
            }
            throw ex;
        }
    }

    private boolean isNameUniqueConstraintViolation(DataIntegrityViolationException ex) {
        return ex.getMessage() != null && ex.getMessage().contains("uk_master_data_name");
    }
}
