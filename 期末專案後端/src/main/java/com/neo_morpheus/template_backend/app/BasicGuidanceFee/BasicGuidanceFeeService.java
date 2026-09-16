package com.neo_morpheus.template_backend.app.BasicGuidanceFee;

import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.BasicGuidanceFee;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeCreateModal;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeUpdateModal;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeViewModal;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Mapper.BasicGuidanceFeeMapper;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class BasicGuidanceFeeService {

    private final BasicGuidanceFeeRepository basicGuidanceFeeRepository;
    private final BasicGuidanceFeeMapper basicGuidanceFeeMapper;
    private final UuidRetryExecutor uuidRetryExecutor;

    public BasicGuidanceFeeService(
        BasicGuidanceFeeRepository basicGuidanceFeeRepository,
        BasicGuidanceFeeMapper basicGuidanceFeeMapper,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.basicGuidanceFeeRepository = basicGuidanceFeeRepository;
        this.basicGuidanceFeeMapper = basicGuidanceFeeMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public BasicGuidanceFeeViewModal create(BasicGuidanceFeeCreateModal request) {
        try {
            return uuidRetryExecutor.executeWithUuid(id -> {
                BasicGuidanceFee basicGuidanceFee = basicGuidanceFeeMapper.toEntity(request);
                basicGuidanceFee.setId(id);
                BasicGuidanceFee saved = basicGuidanceFeeRepository.save(basicGuidanceFee);
                return basicGuidanceFeeMapper.toViewModal(saved);
            });
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("建立基本指導費用失敗，請確認資料是否正確", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("建立基本指導費用失敗，請確認欄位格式是否正確", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("建立基本指導費用失敗，請稍後再試", ex);
        }
    }

    @Transactional
    public BasicGuidanceFeeViewModal get(UUID id) {
        BasicGuidanceFee basicGuidanceFee = findOrThrow(id);
        return basicGuidanceFeeMapper.toViewModal(basicGuidanceFee);
    }

    @Transactional
    public Page<BasicGuidanceFeeViewModal> list(
        String formal,
        UUID teacherLevelId,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<BasicGuidanceFee> spec = Specification.where(SpecUtils.<BasicGuidanceFee>like("formal", formal))
            .and(SpecUtils.equal("teacherLevelId", teacherLevelId))
            .and(SpecUtils.greaterThanOrEqualTo("createdAt", createdAt));

        return basicGuidanceFeeRepository.findAll(spec, pageable)
            .map(basicGuidanceFeeMapper::toViewModal);
    }

    @Transactional
    public Optional<BigDecimal> getFee(String formal, UUID teacherLevelId, List<UUID> gradeIds) {
        if (gradeIds == null || gradeIds.isEmpty()) {
            return basicGuidanceFeeRepository.findFeeWithNullGrades(formal, teacherLevelId);
        }
        String gradesJson = "[" + gradeIds.stream()
            .map(id -> "\"" + id + "\"")
            .collect(Collectors.joining(",")) + "]";
        return basicGuidanceFeeRepository.findFee(formal, teacherLevelId, gradesJson);
    }

    @Transactional
    public BasicGuidanceFeeViewModal update(UUID id, BasicGuidanceFeeUpdateModal request) {
        try {
            BasicGuidanceFee basicGuidanceFee = findOrThrow(id);
            basicGuidanceFeeMapper.updateEntity(request, basicGuidanceFee);
            BasicGuidanceFee saved = basicGuidanceFeeRepository.save(basicGuidanceFee);
            return basicGuidanceFeeMapper.toViewModal(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("更新基本指導費用失敗，請確認資料是否正確。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("更新基本指導費用失敗，請確認欄位格式是否正確。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("更新基本指導費用失敗，請稍後再試。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        BasicGuidanceFee basicGuidanceFee = findOrThrow(id);
        basicGuidanceFeeRepository.delete(basicGuidanceFee);
    }

    private BasicGuidanceFee findOrThrow(UUID id) {
        return basicGuidanceFeeRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到基本指導費用資料。id=" + id));
    }
}
