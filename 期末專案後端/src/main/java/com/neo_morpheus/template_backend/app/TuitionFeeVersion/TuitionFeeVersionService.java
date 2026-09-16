package com.neo_morpheus.template_backend.app.TuitionFeeVersion;

import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.TuitionFee;
import com.neo_morpheus.template_backend.app.TuitionFee.TuitionFeeRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionCreateModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionUpdateModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionViewModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Mapper.TuitionFeeVersionMapper;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.TuitionFeeVersion;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Service
public class TuitionFeeVersionService {

    private final TuitionFeeVersionRepository tuitionFeeVersionRepository;
    private final TuitionFeeRepository tuitionFeeRepository;
    private final TuitionFeeVersionMapper tuitionFeeVersionMapper;
    private final UuidRetryExecutor uuidRetryExecutor;

    public TuitionFeeVersionService(
        TuitionFeeVersionRepository tuitionFeeVersionRepository,
        TuitionFeeRepository tuitionFeeRepository,
        TuitionFeeVersionMapper tuitionFeeVersionMapper,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.tuitionFeeVersionRepository = tuitionFeeVersionRepository;
        this.tuitionFeeRepository = tuitionFeeRepository;
        this.tuitionFeeVersionMapper = tuitionFeeVersionMapper;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public TuitionFeeVersionViewModal create(TuitionFeeVersionCreateModal request) {
        ensureEffectiveDateAvailable(request.effectiveDate(), null);
        return uuidRetryExecutor.executeWithUuid(id -> {
            TuitionFeeVersion version = tuitionFeeVersionMapper.toEntity(request);
            version.setId(id);
            TuitionFeeVersion saved = tuitionFeeVersionRepository.save(version);
            copyLatestTuitionFeesTo(saved.getId());
            return tuitionFeeVersionMapper.toViewModal(saved);
        });
    }

    @Transactional
    public TuitionFeeVersionViewModal get(UUID id) {
        return tuitionFeeVersionMapper.toViewModal(findOrThrow(id));
    }

    @Transactional
    public Page<TuitionFeeVersionViewModal> list(String name, Pageable pageable) {
        Page<TuitionFeeVersion> page = name == null || name.isBlank()
            ? tuitionFeeVersionRepository.findAll(pageable)
            : tuitionFeeVersionRepository.findByNameContainingIgnoreCase(name, pageable);
        return page.map(tuitionFeeVersionMapper::toViewModal);
    }

    @Transactional
    public TuitionFeeVersionViewModal update(UUID id, TuitionFeeVersionUpdateModal request) {
        TuitionFeeVersion version = findOrThrow(id);
        ensureEffectiveDateAvailable(request.effectiveDate(), id);
        tuitionFeeVersionMapper.updateEntity(request, version);
        return tuitionFeeVersionMapper.toViewModal(tuitionFeeVersionRepository.save(version));
    }

    @Transactional
    public void delete(UUID id) {
        tuitionFeeVersionRepository.delete(findOrThrow(id));
    }

    public UUID resolveVersionForNewStudent() {
        return tuitionFeeVersionRepository.findFirstByEffectiveDateLessThanEqualOrderByEffectiveDateDesc(LocalDate.now())
            .map(TuitionFeeVersion::getId)
            .orElse(null);
    }

    public UUID resolveBillVersion(Student student) {
        return student.getTuitionFeeVersionId();
    }

    private void ensureEffectiveDateAvailable(LocalDate effectiveDate, UUID excludedId) {
        if (effectiveDate == null) return;
        boolean exists = excludedId == null
            ? tuitionFeeVersionRepository.existsByEffectiveDate(effectiveDate)
            : tuitionFeeVersionRepository.existsByEffectiveDateAndIdNot(effectiveDate, excludedId);
        if (exists) {
            throw new IllegalArgumentException("學費版本生效日不可重複：" + effectiveDate);
        }
    }

    private TuitionFeeVersion findOrThrow(UUID id) {
        return tuitionFeeVersionRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到學費版本，id=" + id));
    }

    private void copyLatestTuitionFeesTo(UUID targetVersionId) {
        for (TuitionFeeVersion sourceVersion : tuitionFeeVersionRepository.findAllByOrderByEffectiveDateDesc()) {
            if (sourceVersion.getId().equals(targetVersionId)) {
                continue;
            }

            List<TuitionFee> sourceFees = tuitionFeeRepository.findByVersionId(sourceVersion.getId());
            if (sourceFees.isEmpty()) {
                continue;
            }

            List<TuitionFee> copies = sourceFees.stream()
                .map(source -> copyTuitionFee(source, targetVersionId))
                .toList();
            tuitionFeeRepository.saveAll(copies);
            return;
        }
    }

    private TuitionFee copyTuitionFee(TuitionFee source, UUID targetVersionId) {
        TuitionFee copy = new TuitionFee();
        copy.setId(UUID.randomUUID());
        copy.setVersionId(targetVersionId);
        copy.setGradeId(source.getGradeId());
        copy.setTeachingMethodId(source.getTeachingMethodId());
        copy.setTeacherLevelId(source.getTeacherLevelId());
        copy.setFee(source.getFee());
        copy.setComment(source.getComment());
        return copy;
    }
}
