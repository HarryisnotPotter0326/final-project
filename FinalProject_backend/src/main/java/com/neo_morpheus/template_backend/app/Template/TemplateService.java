package com.neo_morpheus.template_backend.app.Template;

import com.neo_morpheus.template_backend.app.Dept.DeptRepository;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseScheduleViewModal;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumMemberRepository;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumRepository;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.CurriculumMember;
import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
import com.neo_morpheus.template_backend.app.Grade.GradeRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateAlertViewModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateCreateModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateDuplicateModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateUpdateModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateViewModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Mapper.TemplateMapper;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.TutorCurriculum;
import com.neo_morpheus.template_backend.app.TutorCurriculum.TutorCurriculumRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeService;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.Year;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class TemplateService {

    private static final UUID DEFAULT_DEPT_ID = UUID.fromString("fd06e7b1-cdd9-41b7-98de-3fbab7bee6ac");
    private static final String OUT_OF_SCHEDULE_SLOT = "others";
    private static final List<ScheduleTimeSlot> WEEKDAY_SCHEDULE_TIME_SLOTS = List.of(
        new ScheduleTimeSlot(LocalTime.of(15, 10), LocalTime.of(16, 40)),
        new ScheduleTimeSlot(LocalTime.of(17, 0), LocalTime.of(18, 30)),
        new ScheduleTimeSlot(LocalTime.of(18, 30), LocalTime.of(20, 0)),
        new ScheduleTimeSlot(LocalTime.of(20, 10), LocalTime.of(21, 40))
    );
    private static final List<ScheduleTimeSlot> WEEKEND_SCHEDULE_TIME_SLOTS = List.of(
        new ScheduleTimeSlot(LocalTime.of(9, 0), LocalTime.of(10, 30)),
        new ScheduleTimeSlot(LocalTime.of(10, 40), LocalTime.of(12, 10)),
        new ScheduleTimeSlot(LocalTime.of(13, 30), LocalTime.of(15, 0)),
        new ScheduleTimeSlot(LocalTime.of(15, 10), LocalTime.of(16, 40)),
        new ScheduleTimeSlot(LocalTime.of(17, 0), LocalTime.of(18, 30))
    );

    private final TemplateRepository templateRepository;
    private final TemplateMapper templateMapper;
    private final DeptRepository deptRepository;
    private final DeptScopeService deptScopeService;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final CurriculumRepository curriculumRepository;
    private final CurriculumMemberRepository curriculumMemberRepository;
    private final TutorCurriculumRepository tutorCurriculumRepository;
    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final GradeRepository gradeRepository;
    private final SubjectService subjectService;
    private final TeachingMethodService teachingMethodService;

    public TemplateService(
        TemplateRepository templateRepository,
        TemplateMapper templateMapper,
        DeptRepository deptRepository,
        DeptScopeService deptScopeService,
        UuidRetryExecutor uuidRetryExecutor,
        CurriculumRepository curriculumRepository,
        CurriculumMemberRepository curriculumMemberRepository,
        TutorCurriculumRepository tutorCurriculumRepository,
        TeacherRepository teacherRepository,
        StudentRepository studentRepository,
        GradeRepository gradeRepository,
        SubjectService subjectService,
        TeachingMethodService teachingMethodService
    ) {
        this.templateRepository = templateRepository;
        this.templateMapper = templateMapper;
        this.deptRepository = deptRepository;
        this.deptScopeService = deptScopeService;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.curriculumRepository = curriculumRepository;
        this.curriculumMemberRepository = curriculumMemberRepository;
        this.tutorCurriculumRepository = tutorCurriculumRepository;
        this.teacherRepository = teacherRepository;
        this.studentRepository = studentRepository;
        this.gradeRepository = gradeRepository;
        this.subjectService = subjectService;
        this.teachingMethodService = teachingMethodService;
    }

    @Transactional
    public TemplateViewModal create(TemplateCreateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            UUID deptId = resolveCreateDeptId(manageableDeptIds);
            TemplateCreateModal normalizedRequest = normalize(request);
            ensureChronologicalRange(normalizedRequest.startDate(), normalizedRequest.endDate());
            ensureNoOverlap(deptId, normalizedRequest.startDate(), normalizedRequest.endDate());
            return uuidRetryExecutor.executeWithUuid(id -> {
                Template template = templateMapper.toEntity(normalizedRequest);
                template.setId(id);
                template.setDeptId(deptId);
                Template saved = templateRepository.save(template);
                return templateMapper.toViewModal(saved);
            });
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課表建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課表建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("課表建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public TemplateViewModal duplicate(TemplateDuplicateModal request) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        Template source = findOrThrowInScope(request.templateId(), manageableDeptIds);
        LocalDate startDate = request.startDate();
        LocalDate endDate = request.endDate();
        ensureChronologicalRange(startDate, endDate);
        ensureNoOverlap(source.getDeptId(), startDate, endDate);
        String duplicateName = nextDuplicateName(source);

        return uuidRetryExecutor.executeWithUuid(newTemplateId -> {
            Template duplicate = new Template();
            duplicate.setId(newTemplateId);
            duplicate.setName(duplicateName);
            duplicate.setDeptId(source.getDeptId());
            duplicate.setStartDate(startDate);
            duplicate.setEndDate(endDate);
            duplicate.setComment(source.getComment());
            Template savedTemplate = templateRepository.save(duplicate);

            List<Curriculum> sourceCurriculums = curriculumRepository
                .findByTemplateIdOrderByWeekAscStartTimeAsc(source.getId());
            Map<UUID, UUID> curriculumIdMap = new LinkedHashMap<>();
            List<Curriculum> duplicatedCurriculums = sourceCurriculums.stream()
                .map(sourceCurriculum -> {
                    UUID newCurriculumId = UUID.randomUUID();
                    curriculumIdMap.put(sourceCurriculum.getId(), newCurriculumId);

                    Curriculum duplicatedCurriculum = new Curriculum();
                    duplicatedCurriculum.setId(newCurriculumId);
                    duplicatedCurriculum.setTemplateId(newTemplateId);
                    duplicatedCurriculum.setSubjectId(sourceCurriculum.getSubjectId());
                    duplicatedCurriculum.setTeachingMethodId(sourceCurriculum.getTeachingMethodId());
                    duplicatedCurriculum.setWeek(sourceCurriculum.getWeek());
                    duplicatedCurriculum.setStartTime(sourceCurriculum.getStartTime());
                    duplicatedCurriculum.setEndTime(sourceCurriculum.getEndTime());
                    duplicatedCurriculum.setComment(sourceCurriculum.getComment());
                    return duplicatedCurriculum;
                })
                .toList();
            curriculumRepository.saveAll(duplicatedCurriculums);

            if (!sourceCurriculums.isEmpty()) {
                List<CurriculumMember> duplicatedMembers = curriculumMemberRepository
                    .findByCurriculumIdIn(sourceCurriculums.stream().map(Curriculum::getId).toList())
                    .stream()
                    .map(sourceMember -> {
                        CurriculumMember duplicatedMember = new CurriculumMember();
                        duplicatedMember.setId(UUID.randomUUID());
                        duplicatedMember.setRole(sourceMember.getRole());
                        duplicatedMember.setCurriculumId(curriculumIdMap.get(sourceMember.getCurriculumId()));
                        duplicatedMember.setPersonId(sourceMember.getPersonId());
                        duplicatedMember.setGradeId(sourceMember.getGradeId());
                        return duplicatedMember;
                    })
                    .toList();
                curriculumMemberRepository.saveAll(duplicatedMembers);
            }

            List<TutorCurriculum> duplicatedTutorCurriculums = tutorCurriculumRepository
                .findByTemplateIdOrderByWeekAscStartTimeAsc(source.getId())
                .stream()
                .map(sourceTutorCurriculum -> {
                    TutorCurriculum duplicatedTutorCurriculum = new TutorCurriculum();
                    duplicatedTutorCurriculum.setId(UUID.randomUUID());
                    duplicatedTutorCurriculum.setTemplateId(newTemplateId);
                    duplicatedTutorCurriculum.setTeacherId(sourceTutorCurriculum.getTeacherId());
                    duplicatedTutorCurriculum.setWeek(sourceTutorCurriculum.getWeek());
                    duplicatedTutorCurriculum.setStartTime(sourceTutorCurriculum.getStartTime());
                    duplicatedTutorCurriculum.setEndTime(sourceTutorCurriculum.getEndTime());
                    duplicatedTutorCurriculum.setComment(sourceTutorCurriculum.getComment());
                    return duplicatedTutorCurriculum;
                })
                .toList();
            tutorCurriculumRepository.saveAll(duplicatedTutorCurriculums);

            return templateMapper.toViewModal(savedTemplate);
        });
    }

    private String nextDuplicateName(Template source) {
        Matcher sourceSuffix = Pattern.compile("^(.*)\\((\\d+)\\)$").matcher(source.getName());
        String baseName = sourceSuffix.matches() ? sourceSuffix.group(1) : source.getName();
        Pattern duplicatePattern = Pattern.compile("^" + Pattern.quote(baseName) + "\\((\\d+)\\)$");

        int nextNumber = templateRepository.findAll().stream()
            .filter(template -> source.getDeptId().equals(template.getDeptId()))
            .map(Template::getName)
            .map(duplicatePattern::matcher)
            .filter(Matcher::matches)
            .mapToInt(matcher -> Integer.parseInt(matcher.group(1)))
            .max()
            .orElse(0) + 1;
        return baseName + "(" + nextNumber + ")";
    }

    @Transactional
    public TemplateViewModal get(UUID id) {
        return templateMapper.toViewModal(findOrThrowInScope(id, requireManageableDeptIds()));
    }

    @Transactional
    public Page<TemplateViewModal> list(String name, LocalDate startDate, LocalDate endDate, Pageable pageable) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        Specification<Template> spec = Specification.where(SpecUtils.<Template>like("name", name))
            .and(SpecUtils.in("deptId", manageableDeptIds));
        Sort sort = pageable.getSort().isSorted() ? pageable.getSort() : Sort.by(Sort.Direction.ASC, "createdAt");
        List<Template> templates = templateRepository.findAll(spec, sort);

        if (startDate != null || endDate != null) {
            LocalDate filterStart = startDate != null ? startDate : endDate;
            LocalDate filterEnd = endDate != null ? endDate : startDate;
            templates = templates.stream()
                .filter(template -> TemplateDateSupport.overlaps(
                    template.getStartDate(),
                    template.getEndDate(),
                    filterStart,
                    filterEnd
                ))
                .toList();
        }

        List<TemplateViewModal> items = templates.stream().map(templateMapper::toViewModal).toList();
        int start = Math.toIntExact(pageable.getOffset());
        if (start >= items.size()) {
            return new PageImpl<>(List.of(), pageable, items.size());
        }
        int end = Math.min(start + pageable.getPageSize(), items.size());
        return new PageImpl<>(items.subList(start, end), pageable, items.size());
    }

    @Transactional
    public List<SelectionView> listSelections() {
        return templateRepository.findSelectionsByDeptIds(requireManageableDeptIds());
    }

    @Transactional
    public CourseScheduleViewModal getSchedule(UUID id) {
        Template template = findOrThrowInScope(id, requireManageableDeptIds());
        List<Curriculum> curriculums = curriculumRepository.findByTemplateIdOrderByWeekAscStartTimeAsc(template.getId());
        List<TutorCurriculum> tutorCurriculums = tutorCurriculumRepository.findByTemplateIdOrderByWeekAscStartTimeAsc(template.getId());
        List<CurriculumMember> members = curriculums.isEmpty()
            ? List.of()
            : curriculumMemberRepository.findByCurriculumIdIn(curriculums.stream().map(Curriculum::getId).toList());

        Map<UUID, List<CurriculumMember>> membersByCurriculumId = members.stream()
            .collect(Collectors.groupingBy(CurriculumMember::getCurriculumId, LinkedHashMap::new, Collectors.toList()));

        Set<UUID> teacherIds = new LinkedHashSet<>();
        Set<UUID> studentIds = new LinkedHashSet<>();
        Set<UUID> gradeIds = new LinkedHashSet<>();
        Set<UUID> subjectIds = new LinkedHashSet<>();
        Set<UUID> teachingMethodIds = new LinkedHashSet<>();

        for (TutorCurriculum tutorCurriculum : tutorCurriculums) {
            teacherIds.add(tutorCurriculum.getTeacherId());
        }
        for (Curriculum curriculum : curriculums) {
            subjectIds.add(curriculum.getSubjectId());
            teachingMethodIds.add(curriculum.getTeachingMethodId());
        }
        for (CurriculumMember member : members) {
            if ("Teacher".equals(member.getRole())) {
                teacherIds.add(member.getPersonId());
            } else if ("Student".equals(member.getRole())) {
                studentIds.add(member.getPersonId());
                if (member.getGradeId() != null) {
                    gradeIds.add(member.getGradeId());
                }
            }
        }

        Map<UUID, String> teacherNameMap = loadTeacherNameMap(teacherIds);
        Map<UUID, String> studentNameMap = loadStudentNameMap(studentIds);
        Map<UUID, String> gradeNameMap = loadGradeNameMap(gradeIds);
        Map<UUID, String> subjectNameMap = subjectService.getNameMap(subjectIds);
        Map<UUID, String> teachingMethodNameMap = teachingMethodService.getNameMap(teachingMethodIds);

        Map<Integer, List<TutorCurriculum>> tutorsByWeek = tutorCurriculums.stream()
            .collect(Collectors.groupingBy(TutorCurriculum::getWeek, LinkedHashMap::new, Collectors.toList()));
        Map<Integer, List<Curriculum>> curriculumsByWeek = curriculums.stream()
            .collect(Collectors.groupingBy(Curriculum::getWeek, LinkedHashMap::new, Collectors.toList()));

        List<CourseScheduleViewModal.CourseScheduleDayViewModal> days = new ArrayList<>();
        for (int week = 1; week <= 7; week++) {
            int currentWeek = week;
            List<CourseScheduleViewModal.CourseScheduleTutorViewModal> tutorItems = tutorsByWeek.getOrDefault(currentWeek, List.of()).stream()
                .sorted(Comparator.comparing(TutorCurriculum::getStartTime).thenComparing(TutorCurriculum::getTeacherId))
                .map(tutorCurriculum -> new CourseScheduleViewModal.CourseScheduleTutorViewModal(
                    tutorCurriculum.getId(),
                    teacherNameMap.get(tutorCurriculum.getTeacherId())
                ))
                .toList();

            Map<String, Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>>> courseItemsBySlot = initializeCourseSlots(currentWeek);
            List<Curriculum> weekCurriculums = curriculumsByWeek.getOrDefault(currentWeek, List.of()).stream()
                .sorted(Comparator.comparing(Curriculum::getStartTime).thenComparing(Curriculum::getId))
                .toList();

            for (Curriculum curriculum : weekCurriculums) {
                List<CurriculumMember> curriculumMembers = membersByCurriculumId.getOrDefault(curriculum.getId(), List.of());
                String teacherName = curriculumMembers.stream()
                    .filter(member -> "Teacher".equals(member.getRole()))
                    .map(member -> teacherNameMap.get(member.getPersonId()))
                    .filter(name -> name != null)
                    .findFirst()
                    .orElse(null);

                List<CurriculumMember> studentMembers = curriculumMembers.stream()
                    .filter(member -> "Student".equals(member.getRole()))
                    .toList();
                if (studentMembers.isEmpty()) {
                    addScheduleCourseItem(courseItemsBySlot, currentWeek, curriculum, null, teacherName, null, subjectNameMap, teachingMethodNameMap);
                    continue;
                }
                for (CurriculumMember studentMember : studentMembers) {
                    addScheduleCourseItem(
                        courseItemsBySlot,
                        currentWeek,
                        curriculum,
                        studentNameMap.get(studentMember.getPersonId()),
                        teacherName,
                        studentMember.getGradeId() == null ? null : gradeNameMap.get(studentMember.getGradeId()),
                        subjectNameMap,
                        teachingMethodNameMap
                    );
                }
            }

            days.add(new CourseScheduleViewModal.CourseScheduleDayViewModal(
                null,
                currentWeek,
                tutorItems,
                courseItemsBySlot
            ));
        }

        return new CourseScheduleViewModal(days);
    }

    @Transactional
    public TemplateViewModal update(UUID id, TemplateUpdateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            Template template = findOrThrowInScope(id, manageableDeptIds);
            UUID deptId = template.getDeptId();
            TemplateUpdateModal normalizedRequest = normalize(request);
            ensureChronologicalRange(normalizedRequest.startDate(), normalizedRequest.endDate());
            ensureNoOverlap(id, deptId, normalizedRequest.startDate(), normalizedRequest.endDate());
            templateMapper.updateEntity(normalizedRequest, template);
            template.setDeptId(deptId);
            return templateMapper.toViewModal(templateRepository.save(template));
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課表更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課表更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("課表更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        templateRepository.delete(findOrThrowInScope(id, requireManageableDeptIds()));
    }

    @Transactional
    public TemplateAlertViewModal getAlert() {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        int year = Year.now().getValue();
        LocalDate yearStart = LocalDate.of(year, 1, 1);
        LocalDate yearEnd = LocalDate.of(year, 12, 31);

        List<String> uncoveredRanges = new ArrayList<>();
        LocalDate gapStart = null;
        List<Template> templates = templateRepository.findAll(
            Specification.where(SpecUtils.<Template>in("deptId", manageableDeptIds)),
            Sort.by(Sort.Direction.ASC, "startDate", "endDate")
        );

        for (LocalDate date = yearStart; !date.isAfter(yearEnd); date = date.plusDays(1)) {
            boolean covered = false;
            for (Template template : templates) {
                if (TemplateDateSupport.contains(template.getStartDate(), template.getEndDate(), date)) {
                    covered = true;
                    break;
                }
            }
            if (!covered && gapStart == null) {
                gapStart = date;
            }
            if (covered && gapStart != null) {
                uncoveredRanges.add(formatRange(gapStart, date.minusDays(1)));
                gapStart = null;
            }
        }
        if (gapStart != null) {
            uncoveredRanges.add(formatRange(gapStart, yearEnd));
        }

        if (uncoveredRanges.isEmpty()) {
            return new TemplateAlertViewModal("");
        }
        return new TemplateAlertViewModal(
            "目前 " + String.join(", ", uncoveredRanges) + " 並無課表，請記得去新增或更新時間。"
        );
    }

    @Transactional
    public List<Template> findTemplatesOverlapping(LocalDate startDate, LocalDate endDate) {
        return templateRepository.findAll(Sort.by(Sort.Direction.ASC, "startDate", "endDate")).stream()
            .filter(template -> TemplateDateSupport.overlapsDateRange(template.getStartDate(), template.getEndDate(), startDate, endDate))
            .toList();
    }

    public boolean isActiveOnDate(Template template, LocalDate date) {
        return TemplateDateSupport.contains(template.getStartDate(), template.getEndDate(), date);
    }

    Template findForGeneration(UUID id) {
        return findOrThrowInScope(id, requireManageableDeptIds());
    }

    private Template findOrThrow(UUID id) {
        return templateRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到課表，id=" + id));
    }

    private Template findOrThrowInScope(UUID id, Set<UUID> manageableDeptIds) {
        return templateRepository.findByIdAndDeptIdIn(id, manageableDeptIds)
            .orElseThrow(() -> new SecurityException("無權限存取此課表資料。id=" + id));
    }

    private TemplateCreateModal normalize(TemplateCreateModal request) {
        return request;
    }

    private TemplateUpdateModal normalize(TemplateUpdateModal request) {
        return request;
    }

    private void ensureNoOverlap(UUID deptId, LocalDate startDate, LocalDate endDate) {
        List<Template> sameDeptTemplates = findSameDeptTemplates(deptId, null);
        boolean overlapping = sameDeptTemplates.stream()
            .anyMatch(template -> TemplateDateSupport.overlaps(template.getStartDate(), template.getEndDate(), startDate, endDate));
        if (overlapping) {
            throw new IllegalArgumentException(buildOverlapMessage(startDate, endDate, sameDeptTemplates));
        }
    }

    private void ensureChronologicalRange(LocalDate startDate, LocalDate endDate) {
        if (startDate.isAfter(endDate)) {
            throw new IllegalArgumentException("開始日期不可晚於結束日期。");
        }
        if (startDate.equals(endDate)) {
            throw new IllegalArgumentException("開始日期與結束日期不可相同。");
        }
    }

    private void ensureNoOverlap(UUID id, UUID deptId, LocalDate startDate, LocalDate endDate) {
        List<Template> sameDeptTemplates = findSameDeptTemplates(deptId, id);
        boolean overlapping = sameDeptTemplates.stream()
            .anyMatch(template -> TemplateDateSupport.overlaps(template.getStartDate(), template.getEndDate(), startDate, endDate));
        if (overlapping) {
            throw new IllegalArgumentException(buildOverlapMessage(startDate, endDate, sameDeptTemplates));
        }
    }

    private List<Template> findSameDeptTemplates(UUID deptId, UUID excludedId) {
        return templateRepository.findAll().stream()
            .filter(template -> deptId.equals(template.getDeptId()))
            .filter(template -> excludedId == null || !template.getId().equals(excludedId))
            .sorted((left, right) -> {
                int startCompare = left.getStartDate().compareTo(right.getStartDate());
                if (startCompare != 0) {
                    return startCompare;
                }
                return left.getEndDate().compareTo(right.getEndDate());
            })
            .toList();
    }

    private String buildOverlapMessage(LocalDate startDate, LocalDate endDate, List<Template> sameDeptTemplates) {
        String existingRanges = sameDeptTemplates.isEmpty()
            ? "無"
            : String.join("、", sameDeptTemplates.stream()
                .map(template -> template.getName() + "(" + template.getStartDate() + " ~ " + template.getEndDate() + ")")
                .toList());
        List<String> uncoveredRanges = getUncoveredRanges(sameDeptTemplates);
        String uncovered = uncoveredRanges.isEmpty() ? "無" : String.join("、", uncoveredRanges);
        return "課表日期區間不可重疊；欲排區間：" + startDate + " ~ " + endDate
            + "；同分部目前課表：" + existingRanges
            + "；今年尚未排課區間：" + uncovered;
    }

    private List<String> getUncoveredRanges(List<Template> templates) {
        int year = Year.now().getValue();
        LocalDate yearStart = LocalDate.of(year, 1, 1);
        LocalDate yearEnd = LocalDate.of(year, 12, 31);
        List<String> uncoveredRanges = new ArrayList<>();
        LocalDate gapStart = null;

        for (LocalDate date = yearStart; !date.isAfter(yearEnd); date = date.plusDays(1)) {
            boolean covered = false;
            for (Template template : templates) {
                if (TemplateDateSupport.contains(template.getStartDate(), template.getEndDate(), date)) {
                    covered = true;
                    break;
                }
            }
            if (!covered && gapStart == null) {
                gapStart = date;
            }
            if (covered && gapStart != null) {
                uncoveredRanges.add(formatRange(gapStart, date.minusDays(1)));
                gapStart = null;
            }
        }
        if (gapStart != null) {
            uncoveredRanges.add(formatRange(gapStart, yearEnd));
        }
        return uncoveredRanges;
    }

    private UUID resolveDeptIdOrDefault(UUID deptId, Set<UUID> manageableDeptIds) {
        UUID resolved = deptId == null ? DEFAULT_DEPT_ID : deptId;
        ensureDeptExistsAndInScope(resolved, manageableDeptIds);
        return resolved;
    }

    private UUID resolveCreateDeptId(Set<UUID> manageableDeptIds) {
        if (manageableDeptIds.contains(DEFAULT_DEPT_ID)) {
            return DEFAULT_DEPT_ID;
        }

        List<UUID> assignedDeptIds = deptScopeService.resolveAssignedDeptIdsForCurrentUserRole().stream()
            .filter(manageableDeptIds::contains)
            .distinct()
            .toList();
        if (assignedDeptIds.size() == 1) {
            return assignedDeptIds.get(0);
        }

        throw new SecurityException(
            "目前角色有多個直屬分部，無法判斷課表模板所屬分部。請切換至單一分部角色後再建立。"
        );
    }

    private void ensureDeptExistsAndInScope(UUID deptId, Set<UUID> manageableDeptIds) {
        if (!deptRepository.existsById(deptId)) {
            throw new EntityNotFoundException("找不到分部，id=" + deptId);
        }
        if (!manageableDeptIds.contains(deptId)) {
            throw new SecurityException("無權限操作此分部資料。deptId=" + deptId);
        }
    }

    private Set<UUID> requireManageableDeptIds() {
        Set<UUID> manageableDeptIds = DeptScopeContext.getDeptIds();
        if (manageableDeptIds.isEmpty()) {
            throw new SecurityException("目前角色沒有可管理的分部。");
        }
        return manageableDeptIds;
    }

    private String formatRange(LocalDate startDate, LocalDate endDate) {
        return startDate + " ~ " + endDate;
    }

    private void addScheduleCourseItem(
        Map<String, Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>>> courseItemsBySlot,
        Integer week,
        Curriculum curriculum,
        String studentName,
        String teacherName,
        String gradeName,
        Map<UUID, String> subjectNameMap,
        Map<UUID, String> teachingMethodNameMap
    ) {
        CourseScheduleViewModal.CourseScheduleCourseItemViewModal courseItem = new CourseScheduleViewModal.CourseScheduleCourseItemViewModal(
            curriculum.getId(),
            studentName,
            curriculum.getStartTime(),
            curriculum.getEndTime(),
            teacherName,
            gradeName,
            subjectNameMap.get(curriculum.getSubjectId())
        );
        courseItemsBySlot
            .computeIfAbsent(resolveCourseSlotKey(week, curriculum.getStartTime()), ignored -> initializeCourseProgramGroups())
            .computeIfAbsent(resolveScheduleProgramKey(teachingMethodNameMap.get(curriculum.getTeachingMethodId())), ignored -> new ArrayList<>())
            .add(courseItem);
    }

    private Map<String, Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>>> initializeCourseSlots(Integer week) {
        Map<String, Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>>> courseSlots = new LinkedHashMap<>();
        for (ScheduleTimeSlot slot : scheduleTimeSlots(week)) {
            courseSlots.put(slot.label(), initializeCourseProgramGroups());
        }
        return courseSlots;
    }

    private Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>> initializeCourseProgramGroups() {
        Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>> programGroups = new LinkedHashMap<>();
        programGroups.put("ps1", new ArrayList<>());
        programGroups.put("ps2", new ArrayList<>());
        return programGroups;
    }

    private String resolveCourseSlotKey(Integer week, LocalTime startTime) {
        for (ScheduleTimeSlot slot : scheduleTimeSlots(week)) {
            if (!startTime.isBefore(slot.start()) && startTime.isBefore(slot.end())) {
                return slot.label();
            }
        }
        return OUT_OF_SCHEDULE_SLOT;
    }

    private List<ScheduleTimeSlot> scheduleTimeSlots(Integer week) {
        return week >= 6 ? WEEKEND_SCHEDULE_TIME_SLOTS : WEEKDAY_SCHEDULE_TIME_SLOTS;
    }

    private String resolveScheduleProgramKey(String teachingMethodName) {
        if ("一對一".equals(teachingMethodName)) {
            return "ps1";
        }
        if ("一對二".equals(teachingMethodName)) {
            return "ps2";
        }
        return "others";
    }

    private Map<UUID, String> loadTeacherNameMap(Set<UUID> teacherIds) {
        if (teacherIds.isEmpty()) {
            return Map.of();
        }
        return teacherRepository.findAllById(teacherIds).stream()
            .collect(Collectors.toMap(Teacher::getId, Teacher::getName, (left, right) -> left, LinkedHashMap::new));
    }

    private Map<UUID, String> loadStudentNameMap(Set<UUID> studentIds) {
        if (studentIds.isEmpty()) {
            return Map.of();
        }
        return studentRepository.findAllById(studentIds).stream()
            .collect(Collectors.toMap(Student::getId, Student::getName, (left, right) -> left, LinkedHashMap::new));
    }

    private Map<UUID, String> loadGradeNameMap(Set<UUID> gradeIds) {
        if (gradeIds.isEmpty()) {
            return Map.of();
        }
        return gradeRepository.findAllById(gradeIds).stream()
            .collect(Collectors.toMap(Grade::getId, Grade::getName, (left, right) -> left, LinkedHashMap::new));
    }

    private record ScheduleTimeSlot(LocalTime start, LocalTime end) {
        private String label() {
            return start + " ~ " + end;
        }
    }
}
