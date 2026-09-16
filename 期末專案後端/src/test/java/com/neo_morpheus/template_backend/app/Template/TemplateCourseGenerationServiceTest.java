package com.neo_morpheus.template_backend.app.Template;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Course.CourseService;
import com.neo_morpheus.template_backend.app.Course.CourseRepository;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumService;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.TutorCurriculum.TutorCurriculumService;
import com.neo_morpheus.template_backend.app.TutorDuty.TutorDutyRepository;
import com.neo_morpheus.template_backend.app.TutorDuty.TutorDutyService;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

class TemplateCourseGenerationServiceTest {

    @Mock private TemplateService templateService;
    @Mock private CurriculumService curriculumService;
    @Mock private TutorCurriculumService tutorCurriculumService;
    @Mock private CourseService courseService;
    @Mock private CourseRepository courseRepository;
    @Mock private TutorDutyRepository tutorDutyRepository;
    @Mock private TutorDutyService tutorDutyService;

    private TemplateCourseGenerationService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service = new TemplateCourseGenerationService(
            templateService,
            curriculumService,
            tutorCurriculumService,
            courseService,
            courseRepository,
            tutorDutyRepository,
            tutorDutyService
        );
    }

    @Test
    void generateCreatesMatchingCoursesAcrossYearBoundary() {
        UUID templateId = UUID.randomUUID();
        UUID curriculumId = UUID.randomUUID();
        Template template = new Template();
        template.setId(templateId);
        Curriculum curriculum = new Curriculum();
        curriculum.setId(curriculumId);
        curriculum.setTemplateId(templateId);
        curriculum.setWeek(1);
        curriculum.setStartTime(LocalTime.of(17, 0));
        curriculum.setEndTime(LocalTime.of(18, 30));

        when(templateService.findForGeneration(templateId)).thenReturn(template);
        when(templateService.isActiveOnDate(eq(template), any(LocalDate.class))).thenReturn(true);
        when(curriculumService.findByTemplateId(templateId)).thenReturn(List.of(curriculum));
        when(curriculumService.findMembersByCurriculumId(curriculumId)).thenReturn(List.of());
        when(tutorCurriculumService.findByTemplateId(templateId)).thenReturn(List.of());

        service.generate(templateId, LocalDate.of(2026, 12, 28), LocalDate.of(2027, 1, 4));

        verify(courseService).createGeneratedCourseFromCurriculum(curriculum, List.of(), LocalDate.of(2026, 12, 28));
        verify(courseService).createGeneratedCourseFromCurriculum(curriculum, List.of(), LocalDate.of(2027, 1, 4));
        verify(courseService, times(2)).createGeneratedCourseFromCurriculum(eq(curriculum), eq(List.of()), any(LocalDate.class));
    }
}
