package com.neo_morpheus.template_backend.app.Course;

import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import com.neo_morpheus.template_backend.app.Course.Domain.CourseAttend;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendViewModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendanceBatchUpdateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseAttendanceUpdateItemModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseCreateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseScheduleViewModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseSplitModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseUpdateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseViewModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Mapper.CourseMapper;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.CurriculumMember;
import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
import com.neo_morpheus.template_backend.app.Grade.GradeRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain.StudentClassBalanceLedger.SourceType;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.Template.TemplateRepository;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.TutorDuty;
import com.neo_morpheus.template_backend.app.TutorDuty.TutorDutyRepository;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.AttendanceStatus;
import com.neo_morpheus.template_backend.common.AttendanceType;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Service
public class CourseService {

    private static final String DEFAULT_GENERATED_COURSE_TYPE = "正式";
    private static final AttendanceStatus DEFAULT_ATTEND_STATUS = AttendanceStatus.未點名;
    private static final BigDecimal ZERO_HOURS = BigDecimal.ZERO.setScale(2);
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

    private final CourseRepository courseRepository;
    private final CourseAttendRepository courseAttendRepository;
    private final CourseMapper courseMapper;
    private final TemplateRepository templateRepository;
    private final TutorDutyRepository tutorDutyRepository;
    private final SubjectService subjectService;
    private final TeachingMethodService teachingMethodService;
    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final GradeRepository gradeRepository;
    private final StudentCourseBalanceService studentCourseBalanceService;
    private final StudentClassBalanceLedgerService studentClassBalanceLedgerService;
    private final UuidRetryExecutor uuidRetryExecutor;

    public CourseService(
        CourseRepository courseRepository,
        CourseAttendRepository courseAttendRepository,
        CourseMapper courseMapper,
        TemplateRepository templateRepository,
        TutorDutyRepository tutorDutyRepository,
        SubjectService subjectService,
        TeachingMethodService teachingMethodService,
        TeacherRepository teacherRepository,
        StudentRepository studentRepository,
        GradeRepository gradeRepository,
        StudentCourseBalanceService studentCourseBalanceService,
        StudentClassBalanceLedgerService studentClassBalanceLedgerService,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.courseRepository = courseRepository;
        this.courseAttendRepository = courseAttendRepository;
        this.courseMapper = courseMapper;
        this.templateRepository = templateRepository;
        this.tutorDutyRepository = tutorDutyRepository;
        this.subjectService = subjectService;
        this.teachingMethodService = teachingMethodService;
        this.teacherRepository = teacherRepository;
        this.studentRepository = studentRepository;
        this.gradeRepository = gradeRepository;
        this.studentCourseBalanceService = studentCourseBalanceService;
        this.studentClassBalanceLedgerService = studentClassBalanceLedgerService;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public CourseViewModal create(CourseCreateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            List<Student> students = validateRequest(
                request.templateId(),
                request.subjectId(),
                request.teachingMethodId(),
                request.date(),
                request.startTime(),
                request.endTime(),
                request.teacherId(),
                request.studentIdList(),
                manageableDeptIds
            );
            requireSchedulingHours(students, request.subjectId(), request.teachingMethodId(), request.startTime(), request.endTime(), null);
            UUID deptId = resolveCourseDeptId(request.templateId(), students, manageableDeptIds);
            return uuidRetryExecutor.executeWithUuid(id -> {
                Course course = courseMapper.toEntity(request);
                course.setId(id);
                course.setDeptId(deptId);
                Course saved = courseRepository.save(course);
                replaceAttends(saved, request.teacherId(), students);
                return toViewModal(saved);
            });
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課程建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課程建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("課程建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public CourseViewModal get(UUID id) {
        return toViewModal(findOrThrowInScope(id, requireManageableDeptIds()));
    }

    @Transactional
    public Page<CourseViewModal> list(
        String studentName,
        String teacherName,
        String type,
        UUID subjectId,
        LocalDate dateFrom,
        LocalDate dateTo,
        Pageable pageable
    ) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        return courseRepository.search(studentName, teacherName, type, subjectId, dateFrom, dateTo, manageableDeptIds, pageable)
            .map(this::toViewModal);
    }

    @Transactional
    public CourseScheduleViewModal getSchedule(LocalDate startDate, LocalDate endDate) {
        return getSchedule(startDate, endDate, null);
    }

    @Transactional
    public CourseScheduleViewModal getSchedule(LocalDate startDate, LocalDate endDate, UUID studentId) {
        if (startDate == null || endDate == null) {
            throw new IllegalArgumentException("start_date 與 end_date 不可為空");
        }
        if (startDate.isAfter(endDate)) {
            throw new IllegalArgumentException("start_date 不可晚於 end_date");
        }

        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        List<Course> courses = courseRepository.findByDateBetweenAndDeptIdIn(startDate, endDate, manageableDeptIds);
        List<TutorDuty> tutorDuties = tutorDutyRepository.findByDateBetweenAndTemplateDeptIdIn(startDate, endDate, manageableDeptIds);
        List<CourseAttend> attends = courses.isEmpty()
            ? List.of()
            : courseAttendRepository.findByCourseIdIn(courses.stream().map(Course::getId).toList());

        if (studentId != null) {
            Set<UUID> courseIdsForStudent = attends.stream()
                .filter(attend -> AttendanceType.Student == attend.getRole())
                .filter(attend -> studentId.equals(attend.getPersonId()))
                .map(CourseAttend::getCourseId)
                .collect(Collectors.toCollection(LinkedHashSet::new));

            courses = courses.stream()
                .filter(course -> courseIdsForStudent.contains(course.getId()))
                .toList();

            Set<UUID> filteredCourseIds = courses.stream()
                .map(Course::getId)
                .collect(Collectors.toCollection(LinkedHashSet::new));

            attends = attends.stream()
                .filter(attend -> filteredCourseIds.contains(attend.getCourseId()))
                .filter(attend -> AttendanceType.Student != attend.getRole() || studentId.equals(attend.getPersonId()))
                .toList();
        }

        Map<UUID, List<CourseAttend>> attendsByCourseId = attends.stream()
            .collect(Collectors.groupingBy(CourseAttend::getCourseId, LinkedHashMap::new, Collectors.toList()));

        Set<UUID> teacherIds = new LinkedHashSet<>();
        Set<UUID> studentIds = new LinkedHashSet<>();
        Set<UUID> gradeIds = new LinkedHashSet<>();
        Set<UUID> subjectIds = new LinkedHashSet<>();
        Set<UUID> teachingMethodIds = new LinkedHashSet<>();

        for (TutorDuty tutorDuty : tutorDuties) {
            teacherIds.add(tutorDuty.getTeacherId());
        }
        for (Course course : courses) {
            subjectIds.add(course.getSubjectId());
            teachingMethodIds.add(course.getTeachingMethodId());
        }
        for (CourseAttend attend : attends) {
            if (AttendanceType.Teacher == attend.getRole()) {
                teacherIds.add(attend.getPersonId());
            } else if (AttendanceType.Student == attend.getRole()) {
                studentIds.add(attend.getPersonId());
                if (attend.getGradeId() != null) {
                    gradeIds.add(attend.getGradeId());
                }
            }
        }

        Map<UUID, String> teacherNameMap = loadTeacherNameMap(teacherIds);
        Map<UUID, String> studentNameMap = loadStudentNameMap(studentIds);
        Map<UUID, String> gradeNameMap = loadGradeNameMap(gradeIds);
        Map<UUID, String> subjectNameMap = subjectService.getNameMap(subjectIds);
        Map<UUID, String> teachingMethodNameMap = teachingMethodService.getNameMap(teachingMethodIds);

        Map<LocalDate, List<TutorDuty>> tutorsByDate = tutorDuties.stream()
            .collect(Collectors.groupingBy(TutorDuty::getDate, LinkedHashMap::new, Collectors.toList()));
        Map<LocalDate, List<Course>> coursesByDate = courses.stream()
            .collect(Collectors.groupingBy(Course::getDate, LinkedHashMap::new, Collectors.toList()));

        List<CourseScheduleViewModal.CourseScheduleDayViewModal> days = new ArrayList<>();
        for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) {
            List<CourseScheduleViewModal.CourseScheduleTutorViewModal> tutorItems = tutorsByDate.getOrDefault(date, List.of()).stream()
                .sorted(Comparator.comparing(TutorDuty::getStartTime).thenComparing(TutorDuty::getTeacherId))
                .map(tutorDuty -> new CourseScheduleViewModal.CourseScheduleTutorViewModal(
                    tutorDuty.getId(),
                    teacherNameMap.get(tutorDuty.getTeacherId())
                ))
                .toList();

            Map<String, Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>>> courseItemsBySlot = initializeCourseSlots(date);
            List<Course> dateCourses = coursesByDate.getOrDefault(date, List.of()).stream()
                .sorted(Comparator.comparing(Course::getStartTime).thenComparing(Course::getId))
                .toList();
            for (Course course : dateCourses) {
                List<CourseAttend> courseAttends = attendsByCourseId.getOrDefault(course.getId(), List.of());
                String teacherName = courseAttends.stream()
                    .filter(attend -> AttendanceType.Teacher == attend.getRole())
                    .map(attend -> teacherNameMap.get(attend.getPersonId()))
                    .filter(name -> name != null)
                    .findFirst()
                    .orElse(null);

                List<CourseAttend> studentAttends = courseAttends.stream()
                    .filter(attend -> AttendanceType.Student == attend.getRole())
                    .toList();
                for (CourseAttend studentAttend : studentAttends) {
                    CourseScheduleViewModal.CourseScheduleCourseItemViewModal courseItem = new CourseScheduleViewModal.CourseScheduleCourseItemViewModal(
                        course.getId(),
                        studentNameMap.get(studentAttend.getPersonId()),
                        course.getStartTime(),
                        course.getEndTime(),
                        teacherName,
                        studentAttend.getGradeId() == null ? null : gradeNameMap.get(studentAttend.getGradeId()),
                        subjectNameMap.get(course.getSubjectId())
                    );
                    courseItemsBySlot
                        .computeIfAbsent(resolveCourseSlotKey(date, course.getStartTime()), ignored -> initializeCourseProgramGroups())
                        .computeIfAbsent(resolveScheduleProgramKey(teachingMethodNameMap.get(course.getTeachingMethodId())), ignored -> new ArrayList<>())
                        .add(courseItem);
                }
            }

            days.add(new CourseScheduleViewModal.CourseScheduleDayViewModal(
                date,
                date.getDayOfWeek().getValue(),
                tutorItems,
                courseItemsBySlot
            ));
        }

        return new CourseScheduleViewModal(days);
    }

    private Map<String, Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>>> initializeCourseSlots(LocalDate date) {
        Map<String, Map<String, List<CourseScheduleViewModal.CourseScheduleCourseItemViewModal>>> courseSlots = new LinkedHashMap<>();
        for (ScheduleTimeSlot slot : scheduleTimeSlots(date)) {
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

    private String resolveCourseSlotKey(LocalDate date, LocalTime startTime) {
        for (ScheduleTimeSlot slot : scheduleTimeSlots(date)) {
            if (!startTime.isBefore(slot.start()) && startTime.isBefore(slot.end())) {
                return slot.label();
            }
        }
        return OUT_OF_SCHEDULE_SLOT;
    }

    private List<ScheduleTimeSlot> scheduleTimeSlots(LocalDate date) {
        return date.getDayOfWeek().getValue() >= 6
            ? WEEKEND_SCHEDULE_TIME_SLOTS
            : WEEKDAY_SCHEDULE_TIME_SLOTS;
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

    @Transactional
    public CourseViewModal update(UUID id, CourseUpdateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            List<Student> students = validateRequest(
                request.templateId(),
                request.subjectId(),
                request.teachingMethodId(),
                request.date(),
                request.startTime(),
                request.endTime(),
                request.teacherId(),
                request.studentIdList(),
                manageableDeptIds
            );
            Course course = findOrThrowInScope(id, manageableDeptIds);
            requireSchedulingHours(students, request.subjectId(), request.teachingMethodId(), request.startTime(), request.endTime(), id);
            UUID deptId = resolveCourseDeptId(request.templateId(), students, manageableDeptIds);
            reverseStudentAttendBalances(courseAttendRepository.findByCourseId(id));
            courseAttendRepository.deleteByCourseId(id);

            courseMapper.updateEntity(request, course);
            course.setDeptId(deptId);
            Course saved = courseRepository.save(course);
            replaceAttends(saved, request.teacherId(), students);
            return toViewModal(saved);
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課程更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課程更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("課程更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public List<CourseViewModal> split(UUID id, CourseSplitModal request) {
        try {
            Course course = findOrThrowInScope(id, requireManageableDeptIds());
            List<CourseAttend> originalAttends = courseAttendRepository.findByCourseId(id);
            validateSplitRequest(course, originalAttends, request);

            UUID teacherId = originalAttends.stream()
                .filter(attend -> AttendanceType.Teacher == attend.getRole())
                .map(CourseAttend::getPersonId)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("課程缺少老師資料，無法拆課。id=" + id));
            List<UUID> studentIds = originalAttends.stream()
                .filter(attend -> AttendanceType.Student == attend.getRole())
                .map(CourseAttend::getPersonId)
                .toList();

            reverseStudentAttendBalances(originalAttends);
            courseAttendRepository.deleteByCourseId(id);
            courseRepository.delete(course);
            courseAttendRepository.flush();
            courseRepository.flush();

            List<CourseViewModal> result = new ArrayList<>();
            for (CourseSplitModal.SubCourseModal subCourse : request.subCourses()) {
                result.add(create(new CourseCreateModal(
                    course.getType(),
                    course.getTemplateId(),
                    course.getCurriculumId(),
                    course.getSubjectId(),
                    course.getTeachingMethodId(),
                    subCourse.date(),
                    subCourse.startTime(),
                    subCourse.endTime(),
                    course.getComment(),
                    teacherId,
                    studentIds
                )));
            }
            return result;
        } catch (EntityNotFoundException ex) {
            throw ex;
        } catch (SecurityException ex) {
            throw ex;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("課程拆課失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("課程拆課失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("課程拆課失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Course course = findOrThrowInScope(id, requireManageableDeptIds());
        List<CourseAttend> attends = courseAttendRepository.findByCourseId(id);
        reverseStudentAttendBalances(attends);
        courseAttendRepository.deleteByCourseId(id);
        courseRepository.delete(course);
    }

    @Transactional
    public List<CourseAttendViewModal> updateAttendance(CourseAttendanceBatchUpdateModal request) {
        UUID courseId = request.courseId();
        List<CourseAttendanceUpdateItemModal> updates = request.updates();
        Course course = findOrThrowInScope(courseId, requireManageableDeptIds());
        List<CourseAttend> attends = courseAttendRepository.findByCourseId(courseId);
        Map<String, CourseAttend> attendMap = new HashMap<>();
        for (CourseAttend attend : attends) {
            attendMap.put(buildAttendanceKey(attend.getRole(), attend.getPersonId()), attend);
        }

        Set<String> requestKeys = new LinkedHashSet<>();
        List<CourseAttend> matchedAttends = new ArrayList<>();
        for (CourseAttendanceUpdateItemModal item : updates) {
            validateAttendanceItem(item, course);
            AttendanceType normalizedRole = item.type();
            String key = buildAttendanceKey(normalizedRole, item.personId());
            if (!requestKeys.add(key)) {
                throw new IllegalArgumentException("簽到名單不可重複。type=" + item.type() + ", personId=" + item.personId());
            }
            CourseAttend attend = attendMap.get(key);
            if (attend == null) {
                throw new EntityNotFoundException("找不到課程簽到資料。courseId=" + courseId + ", type=" + item.type() + ", personId=" + item.personId());
            }
            matchedAttends.add(attend);
        }

        for (int index = 0; index < updates.size(); index++) {
            CourseAttendanceUpdateItemModal item = updates.get(index);
            CourseAttend attend = matchedAttends.get(index);
            attend.setAttendStatus(item.status());
            attend.setAttendHours(item.hours().setScale(2, RoundingMode.HALF_UP));
            if (AttendanceType.Student == attend.getRole()) {
                BigDecimal registeredHours = item.hours().setScale(2, RoundingMode.HALF_UP);
                attend.setRegisteredHours(registeredHours);
                attend.setIsRegistered(registeredHours.compareTo(BigDecimal.ZERO) > 0);
                int sourceVersion = studentClassBalanceLedgerService.resolveNextSourceVersion(SourceType.COURSE_ATTEND, attend.getId());
                studentClassBalanceLedgerService.syncCourseAttendBalance(attend, attend.getPersonId(), sourceVersion);
            } else {
                attend.setRegisteredHours(ZERO_HOURS);
                attend.setIsRegistered(Boolean.FALSE);
            }
        }

        List<CourseAttend> saved = courseAttendRepository.saveAll(matchedAttends);
        Set<String> syncedStudentKeys = new LinkedHashSet<>();
        for (CourseAttend attend : saved) {
            if (AttendanceType.Student != attend.getRole()) {
                continue;
            }
            String syncKey = attend.getPersonId() + ":" + course.getSubjectId() + ":" + course.getTeachingMethodId();
            if (!syncedStudentKeys.add(syncKey)) {
                continue;
            }
            studentCourseBalanceService.syncForCourseAttend(
                attend.getPersonId(),
                course.getSubjectId(),
                course.getTeachingMethodId()
            );
        }
        Map<UUID, String> studentNameMap = loadStudentNameMap(saved.stream()
            .filter(attend -> AttendanceType.Student == attend.getRole())
            .map(CourseAttend::getPersonId)
            .collect(Collectors.toSet()));
        Map<UUID, String> teacherNameMap = loadTeacherNameMap(saved.stream()
            .filter(attend -> AttendanceType.Teacher == attend.getRole())
            .map(CourseAttend::getPersonId)
            .collect(Collectors.toSet()));

        return saved.stream()
            .map(attend -> toAttendViewModal(attend, teacherNameMap, studentNameMap))
            .toList();
    }

    @Transactional
    public Course createGeneratedCourseFromCurriculum(Curriculum curriculum, List<CurriculumMember> members, LocalDate date) {
        if (courseRepository.existsByCurriculumIdAndDateAndStartTimeAndEndTime(
            curriculum.getId(),
            date,
            curriculum.getStartTime(),
            curriculum.getEndTime()
        )) {
            return null;
        }

        CurriculumMember teacherMember = members.stream()
            .filter(member -> "Teacher".equals(member.getRole()))
            .findFirst()
            .orElseThrow(() -> new IllegalStateException("課表課程缺少老師，curriculumId=" + curriculum.getId()));
        List<UUID> studentIds = members.stream()
            .filter(member -> "Student".equals(member.getRole()))
            .map(CurriculumMember::getPersonId)
            .toList();
        Template template = templateRepository.findById(curriculum.getTemplateId())
            .orElseThrow(() -> new EntityNotFoundException("找不到課表，id=" + curriculum.getTemplateId()));
        List<Student> students = loadStudentsForGeneration(studentIds, template.getDeptId());
        requireSchedulingHours(students, curriculum.getSubjectId(), curriculum.getTeachingMethodId(),
            curriculum.getStartTime(), curriculum.getEndTime(), null);

        CourseCreateModal request = new CourseCreateModal(
            DEFAULT_GENERATED_COURSE_TYPE,
            curriculum.getTemplateId(),
            curriculum.getId(),
            curriculum.getSubjectId(),
            curriculum.getTeachingMethodId(),
            date,
            curriculum.getStartTime(),
            curriculum.getEndTime(),
            curriculum.getComment(),
            teacherMember.getPersonId(),
            studentIds
        );
        return uuidRetryExecutor.executeWithUuid(id -> {
            Course course = courseMapper.toEntity(request);
            course.setId(id);
            course.setDeptId(template.getDeptId());
            Course saved = courseRepository.save(course);
            replaceAttends(saved, teacherMember.getPersonId(), students);
            return saved;
        });
    }

    private Course findOrThrow(UUID id) {
        return courseRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到課程，id=" + id));
    }

    private void requireSchedulingHours(List<Student> students, UUID subjectId, UUID teachingMethodId,
                                        LocalTime startTime, LocalTime endTime, UUID excludedCourseId) {
        for (Student student : students.stream().sorted(Comparator.comparing(Student::getId)).toList()) {
            studentRepository.lockById(student.getId())
                .orElseThrow(() -> new EntityNotFoundException("找不到學生，id=" + student.getId()));
            studentCourseBalanceService.requireSchedulingHours(student.getId(), subjectId, teachingMethodId,
                startTime, endTime, excludedCourseId);
        }
    }

    private Course findOrThrowInScope(UUID id, Set<UUID> manageableDeptIds) {
        return courseRepository.findByIdAndDeptIdIn(id, manageableDeptIds)
            .orElseThrow(() -> new SecurityException("無權限存取此課程資料。id=" + id));
    }

    private List<Student> validateRequest(
        UUID templateId,
        UUID subjectId,
        UUID teachingMethodId,
        LocalDate date,
        LocalTime startTime,
        LocalTime endTime,
        UUID teacherId,
        List<UUID> studentIdList,
        Set<UUID> manageableDeptIds
    ) {
        if (templateId != null) {
            findTemplateInScope(templateId, manageableDeptIds);
        }
        subjectService.get(subjectId);
        teachingMethodService.get(teachingMethodId);
        if (date == null) {
            throw new IllegalArgumentException("date 不可為空");
        }
        if (startTime == null || endTime == null || !startTime.isBefore(endTime)) {
            throw new IllegalArgumentException("開始時間必須早於結束時間");
        }
        teacherRepository.findById(teacherId)
            .orElseThrow(() -> new EntityNotFoundException("找不到老師，id=" + teacherId));
        return loadStudents(studentIdList, manageableDeptIds);
    }

    private void validateAttendanceItem(CourseAttendanceUpdateItemModal item, Course course) {
        if (item.type() == null) {
            throw new IllegalArgumentException("type 不可為空");
        }
        if (item.status() == null) {
            throw new IllegalArgumentException("status 不可為空");
        }
        if (item.hours() == null || item.hours().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("hours 不可小於 0");
        }
        long courseSeconds = Duration.between(course.getStartTime(), course.getEndTime()).getSeconds();
        if (item.hours().multiply(BigDecimal.valueOf(3600)).compareTo(BigDecimal.valueOf(courseSeconds)) > 0) {
            throw new IllegalArgumentException("點名時數不可超過課程長度");
        }
    }

    private String buildAttendanceKey(AttendanceType role, UUID personId) {
        return role + ":" + personId;
    }

    private void validateSplitRequest(Course course, List<CourseAttend> originalAttends, CourseSplitModal request) {
        boolean hasRegisteredHours = originalAttends.stream()
            .filter(attend -> AttendanceType.Student == attend.getRole())
            .map(CourseAttend::getRegisteredHours)
            .anyMatch(registeredHours -> registeredHours != null && registeredHours.compareTo(BigDecimal.ZERO) > 0);
        if (hasRegisteredHours) {
            throw new IllegalArgumentException("此課程已登入時數，無法拆課。");
        }

        long originalMinutes = Duration.between(course.getStartTime(), course.getEndTime()).toMinutes();
        if (originalMinutes <= 0) {
            throw new IllegalStateException("原課程時間設定錯誤，無法拆課。id=" + course.getId());
        }

        long splitMinutes = 0L;
        for (CourseSplitModal.SubCourseModal subCourse : request.subCourses()) {
            if (subCourse.startTime() == null || subCourse.endTime() == null || !subCourse.startTime().isBefore(subCourse.endTime())) {
                throw new IllegalArgumentException("拆課失敗：子課程開始時間必須早於結束時間。");
            }
            splitMinutes += Duration.between(subCourse.startTime(), subCourse.endTime()).toMinutes();
        }

        if (splitMinutes != originalMinutes) {
            throw new IllegalArgumentException("拆課失敗：拆分後總時數需與原課程一致。");
        }
    }

    private void replaceAttends(Course course, UUID teacherId, List<Student> students) {
        LocalDateTime courseDateTime = LocalDateTime.of(course.getDate(), course.getStartTime());
        Teacher teacher = teacherRepository.findById(teacherId)
            .orElseThrow(() -> new EntityNotFoundException("找不到老師，id=" + teacherId));

        uuidRetryExecutor.executeWithUuid(attendId -> {
            CourseAttend attend = createAttend(attendId, course.getId(), courseDateTime, AttendanceType.Teacher, teacher.getId(), null);
            return courseAttendRepository.save(attend);
        });

        for (Student student : students) {
            uuidRetryExecutor.executeWithUuid(attendId -> {
                CourseAttend attend = createAttend(attendId, course.getId(), courseDateTime, AttendanceType.Student, student.getId(), student.getGradeId());
                return courseAttendRepository.save(attend);
            });
        }
    }

    private CourseAttend createAttend(UUID id, UUID courseId, LocalDateTime courseDateTime, AttendanceType role, UUID personId, UUID gradeId) {
        CourseAttend attend = new CourseAttend();
        attend.setId(id);
        attend.setCourseId(courseId);
        attend.setDate(courseDateTime);
        attend.setRole(role);
        attend.setPersonId(personId);
        attend.setGradeId(gradeId);
        attend.setAttendStatus(DEFAULT_ATTEND_STATUS);
        attend.setAttendHours(ZERO_HOURS);
        attend.setRegisteredHours(ZERO_HOURS);
        attend.setIsRegistered(Boolean.FALSE);
        return attend;
    }

    private List<Student> loadStudents(List<UUID> studentIdList, Set<UUID> manageableDeptIds) {
        List<UUID> uniqueIds = new ArrayList<>(new LinkedHashSet<>(studentIdList));
        List<Student> students = studentRepository.findAllById(uniqueIds);
        if (students.size() != uniqueIds.size()) {
            Set<UUID> foundIds = students.stream().map(Student::getId).collect(Collectors.toSet());
            for (UUID studentId : uniqueIds) {
                if (!foundIds.contains(studentId)) {
                    throw new EntityNotFoundException("找不到學生，id=" + studentId);
                }
            }
        }
        for (Student student : students) {
            if (!manageableDeptIds.contains(student.getDeptId())) {
                throw new SecurityException("無權限操作此學生資料。studentId=" + student.getId());
            }
        }
        Map<UUID, Student> studentMap = students.stream().collect(Collectors.toMap(Student::getId, student -> student));
        return uniqueIds.stream().map(studentMap::get).toList();
    }

    private List<Student> loadStudentsForGeneration(List<UUID> studentIdList, UUID deptId) {
        List<UUID> uniqueIds = new ArrayList<>(new LinkedHashSet<>(studentIdList));
        List<Student> students = studentRepository.findAllById(uniqueIds);
        if (students.size() != uniqueIds.size()) {
            Set<UUID> foundIds = students.stream().map(Student::getId).collect(Collectors.toSet());
            for (UUID studentId : uniqueIds) {
                if (!foundIds.contains(studentId)) {
                    throw new EntityNotFoundException("找不到學生，id=" + studentId);
                }
            }
        }
        for (Student student : students) {
            if (!deptId.equals(student.getDeptId())) {
                throw new IllegalArgumentException("課表課程學生需屬於課表分部。studentId=" + student.getId());
            }
        }
        Map<UUID, Student> studentMap = students.stream().collect(Collectors.toMap(Student::getId, student -> student));
        return uniqueIds.stream().map(studentMap::get).toList();
    }

    private UUID resolveCourseDeptId(UUID templateId, List<Student> students, Set<UUID> manageableDeptIds) {
        UUID deptId = templateId == null
            ? null
            : findTemplateInScope(templateId, manageableDeptIds).getDeptId();
        for (Student student : students) {
            if (deptId == null) {
                deptId = student.getDeptId();
                continue;
            }
            if (!deptId.equals(student.getDeptId())) {
                throw new IllegalArgumentException("課程學生需屬於同一分部。");
            }
        }
        if (deptId == null) {
            throw new IllegalArgumentException("課程缺少可判定分部的學生或課表。");
        }
        if (!manageableDeptIds.contains(deptId)) {
            throw new SecurityException("無權限操作此分部課程。deptId=" + deptId);
        }
        return deptId;
    }

    private Template findTemplateInScope(UUID templateId, Set<UUID> manageableDeptIds) {
        return templateRepository.findByIdAndDeptIdIn(templateId, manageableDeptIds)
            .orElseThrow(() -> new SecurityException("無權限存取此課表資料。id=" + templateId));
    }

    private Set<UUID> requireManageableDeptIds() {
        Set<UUID> manageableDeptIds = DeptScopeContext.getDeptIds();
        if (manageableDeptIds.isEmpty()) {
            throw new SecurityException("目前角色沒有可管理的分部。");
        }
        return manageableDeptIds;
    }

    private void reverseStudentAttendBalances(List<CourseAttend> attends) {
        for (CourseAttend attend : attends) {
            if (AttendanceType.Student != attend.getRole()) {
                continue;
            }
            if (attend.getRegisteredHours() == null || attend.getRegisteredHours().compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            int sourceVersion = studentClassBalanceLedgerService.resolveNextSourceVersion(SourceType.COURSE_ATTEND, attend.getId());
            studentClassBalanceLedgerService.reverseCourseAttendBalance(attend, attend.getPersonId(), sourceVersion);
            Course course = courseRepository.findById(attend.getCourseId()).orElse(null);
            if (course != null) {
                studentCourseBalanceService.syncForCourseAttend(
                    attend.getPersonId(),
                    course.getSubjectId(),
                    course.getTeachingMethodId()
                );
            }
        }
    }

    private CourseViewModal toViewModal(Course course) {
        List<CourseAttend> attends = courseAttendRepository.findByCourseId(course.getId());
        Map<UUID, String> studentNameMap = loadStudentNameMap(attends.stream()
            .filter(attend -> AttendanceType.Student == attend.getRole())
            .map(CourseAttend::getPersonId)
            .collect(Collectors.toSet()));
        Map<UUID, String> teacherNameMap = loadTeacherNameMap(attends.stream()
            .filter(attend -> AttendanceType.Teacher == attend.getRole())
            .map(CourseAttend::getPersonId)
            .collect(Collectors.toSet()));

        CourseAttend teacherAttend = attends.stream()
            .filter(attend -> AttendanceType.Teacher == attend.getRole())
            .findFirst()
            .orElse(null);
        UUID teacherId = teacherAttend == null ? null : teacherAttend.getPersonId();
        String teacherName = teacherId == null ? null : teacherNameMap.get(teacherId);

        List<UUID> studentIds = attends.stream()
            .filter(attend -> AttendanceType.Student == attend.getRole())
            .map(CourseAttend::getPersonId)
            .toList();
        List<String> studentNames = studentIds.stream()
            .map(studentNameMap::get)
            .filter(name -> name != null)
            .toList();

        return new CourseViewModal(
            course.getId(),
            course.getType(),
            course.getDeptId(),
            course.getTemplateId(),
            course.getCurriculumId(),
            course.getSubjectId(),
            subjectService.get(course.getSubjectId()).name(),
            course.getTeachingMethodId(),
            teachingMethodService.get(course.getTeachingMethodId()).name(),
            course.getDate(),
            course.getStartTime(),
            course.getEndTime(),
            course.getComment(),
            teacherId,
            teacherName,
            studentIds,
            studentNames,
            attends.stream().map(attend -> toAttendViewModal(attend, teacherNameMap, studentNameMap)).toList()
        );
    }

    private CourseAttendViewModal toAttendViewModal(CourseAttend attend, Map<UUID, String> teacherNameMap, Map<UUID, String> studentNameMap) {
        String personName = AttendanceType.Teacher == attend.getRole()
            ? teacherNameMap.get(attend.getPersonId())
            : studentNameMap.get(attend.getPersonId());
        return new CourseAttendViewModal(
            attend.getId(),
            attend.getRole(),
            attend.getDate(),
            attend.getPersonId(),
            personName,
            attend.getGradeId(),
            attend.getAttendStatus(),
            attend.getAttendHours(),
            attend.getRegisteredHours(),
            attend.getIsRegistered()
        );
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
