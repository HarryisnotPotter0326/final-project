package com.neo_morpheus.template_backend.app.TuitionFeeVersion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.TuitionFee.Domain.TuitionFee;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.TuitionFee.TuitionFeeRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionCreateModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionViewModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Mapper.TuitionFeeVersionMapper;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.TuitionFeeVersion;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

class TuitionFeeVersionServiceTest {

    @Mock private TuitionFeeVersionRepository tuitionFeeVersionRepository;
    @Mock private TuitionFeeRepository tuitionFeeRepository;
    @Mock private TuitionFeeVersionMapper tuitionFeeVersionMapper;
    @Mock private UuidRetryExecutor uuidRetryExecutor;

    private TuitionFeeVersionService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service = new TuitionFeeVersionService(
            tuitionFeeVersionRepository,
            tuitionFeeRepository,
            tuitionFeeVersionMapper,
            uuidRetryExecutor
        );
    }

    @Test
    @SuppressWarnings("unchecked")
    void createCopiesFeesFromLatestVersionThatHasItems() {
        UUID targetVersionId = UUID.fromString("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
        UUID emptyVersionId = UUID.fromString("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
        UUID sourceVersionId = UUID.fromString("cccccccc-cccc-4ccc-8ccc-cccccccccccc");
        UUID gradeId = UUID.randomUUID();
        UUID teachingMethodId = UUID.randomUUID();
        UUID teacherLevelId = UUID.randomUUID();

        TuitionFeeVersionCreateModal request = new TuitionFeeVersionCreateModal(
            "2027 新制",
            LocalDate.of(2027, 1, 1),
            "copy source"
        );
        TuitionFeeVersion target = version(targetVersionId, LocalDate.of(2027, 1, 1));
        TuitionFeeVersion emptyLatest = version(emptyVersionId, LocalDate.of(2026, 12, 1));
        TuitionFeeVersion source = version(sourceVersionId, LocalDate.of(2026, 1, 1));
        TuitionFee sourceFee = tuitionFee(sourceVersionId, gradeId, teachingMethodId, teacherLevelId);
        TuitionFeeVersionViewModal view = new TuitionFeeVersionViewModal(
            targetVersionId,
            "2027 新制",
            LocalDate.of(2027, 1, 1),
            "copy source",
            null,
            null
        );

        when(uuidRetryExecutor.executeWithUuid(any())).thenAnswer(invocation -> {
            Function<UUID, TuitionFeeVersionViewModal> action = invocation.getArgument(0);
            return action.apply(targetVersionId);
        });
        when(tuitionFeeVersionMapper.toEntity(request)).thenReturn(target);
        when(tuitionFeeVersionRepository.save(target)).thenReturn(target);
        when(tuitionFeeVersionRepository.findAllByOrderByEffectiveDateDesc())
            .thenReturn(List.of(target, emptyLatest, source));
        when(tuitionFeeRepository.findByVersionId(emptyVersionId)).thenReturn(List.of());
        when(tuitionFeeRepository.findByVersionId(sourceVersionId)).thenReturn(List.of(sourceFee));
        when(tuitionFeeVersionMapper.toViewModal(target)).thenReturn(view);

        TuitionFeeVersionViewModal result = service.create(request);

        assertThat(result).isEqualTo(view);

        ArgumentCaptor<List<TuitionFee>> captor = ArgumentCaptor.forClass(List.class);
        verify(tuitionFeeRepository).saveAll(captor.capture());

        assertThat(captor.getValue()).hasSize(1);
        TuitionFee copy = captor.getValue().get(0);
        assertThat(copy.getId()).isNotNull();
        assertThat(copy.getVersionId()).isEqualTo(targetVersionId);
        assertThat(copy.getGradeId()).isEqualTo(gradeId);
        assertThat(copy.getTeachingMethodId()).isEqualTo(teachingMethodId);
        assertThat(copy.getTeacherLevelId()).isEqualTo(teacherLevelId);
        assertThat(copy.getFee()).isEqualByComparingTo("4300");
        assertThat(copy.getComment()).isEqualTo("小一一對一個別指導");
    }

    @Test
    @SuppressWarnings("unchecked")
    void createDoesNotCopyFeesWhenNoVersionHasItems() {
        UUID targetVersionId = UUID.fromString("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
        UUID emptyVersionId = UUID.fromString("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
        TuitionFeeVersionCreateModal request = new TuitionFeeVersionCreateModal(
            "2027 新制",
            LocalDate.of(2027, 1, 1),
            null
        );
        TuitionFeeVersion target = version(targetVersionId, LocalDate.of(2027, 1, 1));
        TuitionFeeVersion emptyLatest = version(emptyVersionId, LocalDate.of(2026, 12, 1));
        TuitionFeeVersionViewModal view = new TuitionFeeVersionViewModal(
            targetVersionId,
            "2027 新制",
            LocalDate.of(2027, 1, 1),
            null,
            null,
            null
        );

        when(uuidRetryExecutor.executeWithUuid(any())).thenAnswer(invocation -> {
            Function<UUID, TuitionFeeVersionViewModal> action = invocation.getArgument(0);
            return action.apply(targetVersionId);
        });
        when(tuitionFeeVersionMapper.toEntity(request)).thenReturn(target);
        when(tuitionFeeVersionRepository.save(target)).thenReturn(target);
        when(tuitionFeeVersionRepository.findAllByOrderByEffectiveDateDesc()).thenReturn(List.of(target, emptyLatest));
        when(tuitionFeeRepository.findByVersionId(emptyVersionId)).thenReturn(List.of());
        when(tuitionFeeVersionMapper.toViewModal(target)).thenReturn(view);

        TuitionFeeVersionViewModal result = service.create(request);

        assertThat(result).isEqualTo(view);
        verify(tuitionFeeRepository, never()).saveAll(any());
    }

    @Test
    void newStudentUsesLatestVersionAlreadyEffectiveToday() {
        UUID versionId = UUID.randomUUID();
        when(tuitionFeeVersionRepository.findFirstByEffectiveDateLessThanEqualOrderByEffectiveDateDesc(LocalDate.now()))
            .thenReturn(Optional.of(version(versionId, LocalDate.now())));

        assertThat(service.resolveVersionForNewStudent()).isEqualTo(versionId);
        verify(tuitionFeeVersionRepository, never())
            .findFirstByEffectiveDateGreaterThanOrderByEffectiveDateAsc(any());
    }

    @Test
    void billUsesStudentBoundVersionWithoutResolvingLatestVersion() {
        UUID versionId = UUID.randomUUID();
        Student student = new Student();
        student.setTuitionFeeVersionId(versionId);

        assertThat(service.resolveBillVersion(student)).isEqualTo(versionId);
    }

    private TuitionFeeVersion version(UUID id, LocalDate effectiveDate) {
        TuitionFeeVersion version = new TuitionFeeVersion();
        version.setId(id);
        version.setName("version");
        version.setEffectiveDate(effectiveDate);
        return version;
    }

    private TuitionFee tuitionFee(UUID versionId, UUID gradeId, UUID teachingMethodId, UUID teacherLevelId) {
        TuitionFee tuitionFee = new TuitionFee();
        tuitionFee.setId(UUID.randomUUID());
        tuitionFee.setVersionId(versionId);
        tuitionFee.setGradeId(gradeId);
        tuitionFee.setTeachingMethodId(teachingMethodId);
        tuitionFee.setTeacherLevelId(teacherLevelId);
        tuitionFee.setFee(new BigDecimal("4300"));
        tuitionFee.setComment("小一一對一個別指導");
        return tuitionFee;
    }
}
