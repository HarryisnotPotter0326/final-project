package com.neo_morpheus.template_backend.app.Grade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeCreateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeUpdateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
import com.neo_morpheus.template_backend.app.Grade.Domain.Mapper.GradeMapper;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

@ExtendWith(MockitoExtension.class)
class GradeServiceTest {
    @Mock private GradeRepository gradeRepository;
    @Mock private GradeMapper gradeMapper;

    @Test
    void createReportsDuplicateOrderAsValidationError() {
        Grade grade = new Grade();
        grade.setSortOrder(4);
        when(gradeMapper.toEntity(any())).thenReturn(grade);
        when(gradeRepository.saveAndFlush(any())).thenThrow(
            new DataIntegrityViolationException("duplicate constraint uk_grade_order")
        );
        GradeService service = new GradeService(
            gradeRepository,
            gradeMapper,
            new UuidRetryExecutor()
        );

        IllegalArgumentException error = assertThrows(
            IllegalArgumentException.class,
            () -> service.create(new GradeCreateModal("小四", null, 4))
        );

        assertEquals("升級排序 4 已被其他年級使用，請輸入其他數字。", error.getMessage());
    }

    @Test
    void updateReportsDuplicateOrderAsValidationError() {
        UUID gradeId = UUID.randomUUID();
        when(gradeRepository.findById(gradeId)).thenReturn(Optional.of(new Grade()));
        when(gradeRepository.saveAndFlush(any())).thenThrow(
            new DataIntegrityViolationException("duplicate constraint uk_grade_order")
        );
        GradeService service = new GradeService(
            gradeRepository,
            gradeMapper,
            new UuidRetryExecutor()
        );

        IllegalArgumentException error = assertThrows(
            IllegalArgumentException.class,
            () -> service.update(gradeId, new GradeUpdateModal("小五", null, 5))
        );

        assertEquals("升級排序 5 已被其他年級使用，請輸入其他數字。", error.getMessage());
    }

    @Test
    void updatePreservesNotFoundException() {
        UUID gradeId = UUID.randomUUID();
        when(gradeRepository.findById(gradeId)).thenReturn(Optional.empty());
        GradeService service = new GradeService(
            gradeRepository,
            gradeMapper,
            new UuidRetryExecutor()
        );

        EntityNotFoundException error = assertThrows(
            EntityNotFoundException.class,
            () -> service.update(gradeId, new GradeUpdateModal("小五", null, 5))
        );

        assertEquals("找不到年級，id=" + gradeId, error.getMessage());
    }
}
