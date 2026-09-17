package com.neo_morpheus.template_backend.app.Grade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeCreateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
import com.neo_morpheus.template_backend.app.Grade.Domain.Mapper.GradeMapper;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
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
        when(gradeRepository.save(any())).thenThrow(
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
}
