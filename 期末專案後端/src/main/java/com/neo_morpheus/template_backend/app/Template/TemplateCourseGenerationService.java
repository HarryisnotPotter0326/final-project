package com.neo_morpheus.template_backend.app.Template;

import com.neo_morpheus.template_backend.app.Course.CourseService;
import com.neo_morpheus.template_backend.app.Course.CourseRepository;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumService;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.CurriculumMember;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateGenerationWeekViewModal;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.TutorCurriculum;
import com.neo_morpheus.template_backend.app.TutorCurriculum.TutorCurriculumService;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyCreateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.TutorDutyRepository;
import com.neo_morpheus.template_backend.app.TutorDuty.TutorDutyService;
import jakarta.transaction.Transactional;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class TemplateCourseGenerationService {

    private final TemplateService templateService;
    private final CurriculumService curriculumService;
    private final TutorCurriculumService tutorCurriculumService;
    private final CourseService courseService;
    private final CourseRepository courseRepository;
    private final TutorDutyRepository tutorDutyRepository;
    private final TutorDutyService tutorDutyService;

    public TemplateCourseGenerationService(
        TemplateService templateService,
        CurriculumService curriculumService,
        TutorCurriculumService tutorCurriculumService,
        CourseService courseService,
        CourseRepository courseRepository,
        TutorDutyRepository tutorDutyRepository,
        TutorDutyService tutorDutyService
    ) {
        this.templateService = templateService;
        this.curriculumService = curriculumService;
        this.tutorCurriculumService = tutorCurriculumService;
        this.courseService = courseService;
        this.courseRepository = courseRepository;
        this.tutorDutyRepository = tutorDutyRepository;
        this.tutorDutyService = tutorDutyService;
    }

    @Transactional
    public void generate(UUID templateId, LocalDate startDate, LocalDate endDate) {
        if (startDate.isAfter(endDate)) {
            throw new IllegalArgumentException("開始日期不可晚於結束日期。");
        }
        Template template = templateService.findForGeneration(templateId);
        generateCoursesForTemplate(template, startDate, endDate);
        generateTutorDutiesForTemplate(template, startDate, endDate);
    }

    @Transactional
    public List<TemplateGenerationWeekViewModal> preview(UUID templateId) {
        Template template = templateService.findForGeneration(templateId);
        List<Curriculum> curriculums = curriculumService.findByTemplateId(templateId);
        LocalDate rangeStart = template.getStartDate();
        LocalDate rangeEnd = template.getEndDate();
        List<TemplateGenerationWeekViewModal> weeks = new ArrayList<>();

        LocalDate cursor = rangeStart;
        int weekNumber = 1;
        while (!cursor.isAfter(rangeEnd)) {
            LocalDate weekStart = cursor;
            LocalDate weekEnd = cursor.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
            if (weekEnd.isAfter(rangeEnd)) {
                weekEnd = rangeEnd;
            }

            LocalDate currentWeekEnd = weekEnd;
            long expectedCount = curriculums.stream()
                .filter(curriculum -> hasMatchingDate(curriculum, weekStart, currentWeekEnd))
                .count();
            long generatedCount = courseRepository
                .findByTemplateIdAndDateBetween(templateId, weekStart, currentWeekEnd)
                .size();
            String status = generatedCount == 0 ? "NOT_GENERATED" : "COMPLETED";
            weeks.add(new TemplateGenerationWeekViewModal(
                weekNumber++, weekStart, currentWeekEnd, expectedCount, generatedCount, status
            ));
            cursor = weekEnd.plusDays(1);
        }
        return weeks;
    }

    private boolean hasMatchingDate(Curriculum curriculum, LocalDate startDate, LocalDate endDate) {
        for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) {
            if (matchesWeek(date, curriculum.getWeek())) {
                return true;
            }
        }
        return false;
    }

    private void generateCoursesForTemplate(Template template, LocalDate startDate, LocalDate endDate) {
        List<Curriculum> curriculums = curriculumService.findByTemplateId(template.getId());
        for (Curriculum curriculum : curriculums) {
            List<CurriculumMember> members = curriculumService.findMembersByCurriculumId(curriculum.getId());
            for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) {
                if (templateService.isActiveOnDate(template, date) && matchesWeek(date, curriculum.getWeek())) {
                    courseService.createGeneratedCourseFromCurriculum(curriculum, members, date);
                }
            }
        }
    }

    private void generateTutorDutiesForTemplate(Template template, LocalDate startDate, LocalDate endDate) {
        List<TutorCurriculum> tutorCurriculums = tutorCurriculumService.findByTemplateId(template.getId());
        for (TutorCurriculum tutorCurriculum : tutorCurriculums) {
            for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) {
                if (!templateService.isActiveOnDate(template, date) || !matchesWeek(date, tutorCurriculum.getWeek())) {
                    continue;
                }
                if (tutorDutyRepository.existsByTutorCurriculumIdAndDateAndStartTimeAndEndTime(
                    tutorCurriculum.getId(),
                    date,
                    tutorCurriculum.getStartTime(),
                    tutorCurriculum.getEndTime()
                )) {
                    continue;
                }
                tutorDutyService.create(new TutorDutyCreateModal(
                    tutorCurriculum.getTemplateId(),
                    tutorCurriculum.getId(),
                    tutorCurriculum.getTeacherId(),
                    date,
                    tutorCurriculum.getStartTime(),
                    tutorCurriculum.getEndTime(),
                    tutorCurriculum.getComment()
                ));
            }
        }
    }

    private boolean matchesWeek(LocalDate date, Integer week) {
        DayOfWeek dayOfWeek = date.getDayOfWeek();
        return dayOfWeek.getValue() == week;
    }
}
