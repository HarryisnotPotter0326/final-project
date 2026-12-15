package com.neo_morpheus.template_backend.app.Template;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Course.CourseRepository;
import com.neo_morpheus.template_backend.app.Course.CourseService;
import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumService;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateGenerationWeekViewModal;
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

    @Test
    void previewMarksWeekPartialWhenOnlySomeExpectedCoursesExist() {
        UUID templateId = UUID.randomUUID();
        LocalDate monday = LocalDate.of(2026, 9, 21);
        Template template = template(templateId, monday, monday);
        Curriculum first = curriculum(templateId, monday.getDayOfWeek().getValue(), LocalTime.of(17, 0));
        Curriculum second = curriculum(templateId, monday.getDayOfWeek().getValue(), LocalTime.of(19, 0));
        Course generated = generatedCourse(first, monday);

        when(templateService.findForGeneration(templateId)).thenReturn(template);
        when(curriculumService.findByTemplateId(templateId)).thenReturn(List.of(first, second));
        when(courseRepository.findByTemplateIdAndDateBetween(templateId, monday, monday))
            .thenReturn(List.of(generated));

        TemplateGenerationWeekViewModal week = service.preview(templateId).get(0);

        assertThat(week.expectedCourseCount()).isEqualTo(2);
        assertThat(week.generatedCourseCount()).isEqualTo(1);
        assertThat(week.status()).isEqualTo("PARTIAL");
    }

    @Test
    void previewMarksWeekCompletedOnlyWhenEveryExpectedCourseExists() {
        UUID templateId = UUID.randomUUID();
        LocalDate monday = LocalDate.of(2026, 9, 21);
        Template template = template(templateId, monday, monday);
        Curriculum first = curriculum(templateId, monday.getDayOfWeek().getValue(), LocalTime.of(17, 0));
        Curriculum second = curriculum(templateId, monday.getDayOfWeek().getValue(), LocalTime.of(19, 0));

        when(templateService.findForGeneration(templateId)).thenReturn(template);
        when(curriculumService.findByTemplateId(templateId)).thenReturn(List.of(first, second));
        when(courseRepository.findByTemplateIdAndDateBetween(templateId, monday, monday))
            .thenReturn(List.of(generatedCourse(first, monday), generatedCourse(second, monday)));

        assertThat(service.preview(templateId).get(0).status()).isEqualTo("COMPLETED");
    }

    @Test
    void previewDoesNotCountUnrelatedTemplateCoursesAsGenerated() {
        UUID templateId = UUID.randomUUID();
        LocalDate monday = LocalDate.of(2026, 9, 21);
        Template template = template(templateId, monday, monday);
        Curriculum expected = curriculum(templateId, monday.getDayOfWeek().getValue(), LocalTime.of(17, 0));
        Curriculum unrelated = curriculum(templateId, monday.getDayOfWeek().getValue(), LocalTime.of(19, 0));

        when(templateService.findForGeneration(templateId)).thenReturn(template);
        when(curriculumService.findByTemplateId(templateId)).thenReturn(List.of(expected));
        when(courseRepository.findByTemplateIdAndDateBetween(templateId, monday, monday))
            .thenReturn(List.of(generatedCourse(unrelated, monday)));

        TemplateGenerationWeekViewModal week = service.preview(templateId).get(0);

        assertThat(week.generatedCourseCount()).isZero();
        assertThat(week.status()).isEqualTo("NOT_GENERATED");
    }

    private Template template(UUID id, LocalDate startDate, LocalDate endDate) {
        Template template = new Template();
        template.setId(id);
        template.setStartDate(startDate);
        template.setEndDate(endDate);
        return template;
    }

    private Curriculum curriculum(UUID templateId, int week, LocalTime startTime) {
        Curriculum curriculum = new Curriculum();
        curriculum.setId(UUID.randomUUID());
        curriculum.setTemplateId(templateId);
        curriculum.setWeek(week);
        curriculum.setStartTime(startTime);
        curriculum.setEndTime(startTime.plusHours(1));
        return curriculum;
    }

    private Course generatedCourse(Curriculum curriculum, LocalDate date) {
        Course course = new Course();
        course.setId(UUID.randomUUID());
        course.setTemplateId(curriculum.getTemplateId());
        course.setCurriculumId(curriculum.getId());
        course.setDate(date);
        course.setStartTime(curriculum.getStartTime());
        course.setEndTime(curriculum.getEndTime());
        return course;
    }
}
