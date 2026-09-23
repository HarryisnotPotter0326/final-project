package com.neo_morpheus.template_backend.app.School;

import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolCreateModal;
import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolUpdateModal;
import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolViewModal;
import com.neo_morpheus.template_backend.app.School.Domain.Mapper.SchoolMapper;
import com.neo_morpheus.template_backend.app.School.Domain.School;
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
public class SchoolService {

    private final SchoolRepository schoolRepository;
    private final SchoolMapper schoolMapper;
    private final UuidRetryExecutor uuidRetryExecutor;

    public SchoolService(
        SchoolRepository schoolRepository,
        SchoolMapper schoolMapper,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.schoolRepository = schoolRepository;
        this.schoolMapper = schoolMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public SchoolViewModal create(SchoolCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                School school = schoolMapper.toEntity(request);
                school.setId(id);
                School saved = schoolRepository.save(school);
                return schoolMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("學校建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("學校建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("學校建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public SchoolViewModal get(UUID id) {
        School school = findOrThrow(id);
        return schoolMapper.toViewModal(school);
    }

    @Transactional
    public Page<SchoolViewModal> list(
        String name,
        String address,
        String comment,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<School> spec = Specification.where(SpecUtils.<School>like("name", name))
            .and(SpecUtils.like("address", address))
            .and(SpecUtils.like("comment", comment))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt));

        return schoolRepository.findAll(spec, pageable)
            .map(schoolMapper::toViewModal);
    }

    @Transactional
    public List<SelectionView> listSelections() {
        return schoolRepository.findSelections();
    }

    @Transactional
    public SchoolViewModal update(UUID id, SchoolUpdateModal request) {
        try {
            School school = findOrThrow(id);
            schoolMapper.updateEntity(request, school);
            School saved = schoolRepository.save(school);
            return schoolMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("學校更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("學校更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (jakarta.persistence.EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new RuntimeException("學校更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        School school = findOrThrow(id);
        schoolRepository.delete(school);
    }

    private School findOrThrow(UUID schoolId) {
        return schoolRepository.findById(schoolId)
            .orElseThrow(() -> new EntityNotFoundException("找不到學校，id=" + schoolId));
    }
}
