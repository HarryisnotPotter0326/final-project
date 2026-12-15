package com.neo_morpheus.template_backend.app.HourlyWage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.BasicGuidanceFeeRepository;
import com.neo_morpheus.template_backend.app.HourlyWage.Domain.Dto.HourlyWageCalculateModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.RaiseRule;
import com.neo_morpheus.template_backend.app.RaiseRule.RaiseRuleRepository;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class HourlyWageDetailTest {
    @Test
    void applicableRaisesReconcileToTotalAndMissingBaseIsExplicit() {
        TeacherRepository teachers = Mockito.mock(TeacherRepository.class);
        StudentRepository students = Mockito.mock(StudentRepository.class);
        TeachingMethodRepository methods = Mockito.mock(TeachingMethodRepository.class);
        BasicGuidanceFeeRepository fees = Mockito.mock(BasicGuidanceFeeRepository.class);
        RaiseRuleRepository raises = Mockito.mock(RaiseRuleRepository.class);
        UUID subject = UUID.randomUUID();
        RaiseRule applicable = new RaiseRule();
        applicable.setId(UUID.randomUUID());
        applicable.setSubjectId(subject);
        applicable.setAmount(new BigDecimal("30.00"));
        RaiseRule other = new RaiseRule();
        other.setId(UUID.randomUUID());
        other.setSubjectId(UUID.randomUUID());
        other.setAmount(new BigDecimal("99.00"));
        when(raises.findAll()).thenReturn(List.of(applicable, other));
        HourlyWageService service = new HourlyWageService(teachers, students, methods, fees, raises, new ObjectMapper());
        var detail = service.calculateDetail(new HourlyWageCalculateModal(null, List.of(), "正式", subject));
        assertThat(detail.baseFee()).isEqualByComparingTo("0");
        assertThat(detail.appliedRaises()).hasSize(1);
        assertThat(detail.total()).isEqualByComparingTo("30.00");
        assertThat(detail.note()).contains("無適用基本費率");
    }
}
