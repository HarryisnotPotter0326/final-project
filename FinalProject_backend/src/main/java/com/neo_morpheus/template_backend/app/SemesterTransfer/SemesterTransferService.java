package com.neo_morpheus.template_backend.app.SemesterTransfer;

import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeViewModal;
import com.neo_morpheus.template_backend.app.Grade.GradeService;
import com.neo_morpheus.template_backend.app.Dept.Relation.DeptClosureRepository;
import com.neo_morpheus.template_backend.app.MasterData.Domain.MasterData;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferDashboardViewModal;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferDashboardViewModal.GradeTransferRuleViewModal;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferSettingsUpdateModal;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferTriggerViewModal;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.SemesterTransferHistory;
import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.SemesterTransferTriggerType;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.common.AuditorContext;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import jakarta.transaction.Transactional;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.temporal.ChronoField;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class SemesterTransferService {

    private static final Logger log = LoggerFactory.getLogger(SemesterTransferService.class);

    private static final String MASTER_DATA_NAME = "SEMESTER_TRANSFER_DATE";
    private static final String DEFAULT_AUTO_TRIGGER_VALUE = "08-01T00:00";
    private static final String MASTER_DATA_DESCRIPTION =
        "學生年級自動升級時間，格式為 MM-dd'T'HH:mm，每年循環執行。";
    private static final UUID SYSTEM_ADMIN_USER_ID = UUID.fromString("a295b438-165a-4723-bf8d-41bc78cca31a");
    private static final DateTimeFormatter RECURRING_DATE_TIME_FORMATTER = new DateTimeFormatterBuilder()
        .appendPattern("MM-dd'T'HH:mm")
        .optionalStart()
        .appendPattern(":ss")
        .optionalEnd()
        .parseDefaulting(ChronoField.SECOND_OF_MINUTE, 0)
        .parseDefaulting(ChronoField.YEAR, 2000)
        .toFormatter();

    private final GradeService gradeService;
    private final StudentRepository studentRepository;
    private final MasterDataRepository masterDataRepository;
    private final SemesterTransferHistoryRepository semesterTransferHistoryRepository;
    private final DeptClosureRepository deptClosureRepository;
    private final UuidRetryExecutor uuidRetryExecutor;
    private final AuditorContext auditorContext;
    private final Object transferLock = new Object();

    public SemesterTransferService(
        GradeService gradeService,
        StudentRepository studentRepository,
        MasterDataRepository masterDataRepository,
        SemesterTransferHistoryRepository semesterTransferHistoryRepository,
        DeptClosureRepository deptClosureRepository,
        UuidRetryExecutor uuidRetryExecutor,
        AuditorContext auditorContext
    ) {
        this.gradeService = gradeService;
        this.studentRepository = studentRepository;
        this.masterDataRepository = masterDataRepository;
        this.semesterTransferHistoryRepository = semesterTransferHistoryRepository;
        this.deptClosureRepository = deptClosureRepository;
        this.uuidRetryExecutor = uuidRetryExecutor;
        this.auditorContext = auditorContext;
    }

    @Transactional
    public SemesterTransferTriggerViewModal triggerManually() {
        requireHeadquarters();
        UUID currentUserId = SecurityContextUtil.getUserId();
        if (currentUserId == null) {
            throw new SecurityException("您尚未被授權.");
        }
        synchronized (transferLock) {
            LocalDateTime now = LocalDateTime.now();
            return executeTransfer(now.getYear(), now, SemesterTransferTriggerType.MANUAL);
        }
    }

    @Transactional
    public SemesterTransferDashboardViewModal getDashboard() {
        requireHeadquarters();
        LocalDateTime now = LocalDateTime.now();
        String autoTriggerValue = masterDataRepository.findByName(MASTER_DATA_NAME)
            .map(MasterData::getValue)
            .orElse(DEFAULT_AUTO_TRIGGER_VALUE);

        List<GradeViewModal> grades = gradeService.listOrdered();
        Map<UUID, UUID> nextGradeByCurrentGradeId = buildNextGradeMap(grades);
        Map<UUID, Long> studentCountByGradeId = nextGradeByCurrentGradeId.isEmpty()
            ? Map.of()
            : studentRepository.findByGradeIdIn(nextGradeByCurrentGradeId.keySet()).stream()
                .collect(Collectors.groupingBy(Student::getGradeId, Collectors.counting()));
        Map<UUID, GradeViewModal> gradeById = grades.stream()
            .collect(Collectors.toMap(GradeViewModal::id, grade -> grade));

        List<GradeTransferRuleViewModal> rules = grades.stream()
            .map(current -> {
                UUID nextGradeId = nextGradeByCurrentGradeId.get(current.id());
                GradeViewModal next = nextGradeId == null ? null : gradeById.get(nextGradeId);
                return new GradeTransferRuleViewModal(
                    current.id(),
                    current.name(),
                    nextGradeId,
                    next == null ? null : next.name(),
                    next == null ? 0 : studentCountByGradeId.getOrDefault(current.id(), 0L).intValue()
                );
            })
            .toList();

        List<SemesterTransferTriggerViewModal> histories = semesterTransferHistoryRepository
            .findAllByOrderByTransferYearDesc()
            .stream()
            .map(this::toTriggerView)
            .toList();

        int affectedStudentCount = rules.stream()
            .mapToInt(GradeTransferRuleViewModal::affectedStudentCount)
            .sum();
        boolean executedThisYear = semesterTransferHistoryRepository.existsByTransferYear(now.getYear());
        LocalDateTime scheduleReference = executedThisYear ? now.plusYears(1) : now;

        return new SemesterTransferDashboardViewModal(
            now.getYear(),
            autoTriggerValue,
            parseAutoTriggerConfig(autoTriggerValue, scheduleReference)
                .map(AutoTriggerConfig::triggerAt)
                .orElse(null),
            executedThisYear,
            affectedStudentCount,
            rules,
            histories
        );
    }

    @Transactional
    public SemesterTransferDashboardViewModal updateSettings(SemesterTransferSettingsUpdateModal request) {
        requireHeadquarters();
        String normalizedValue = normalizeRecurringAutoTriggerValue(request.autoTriggerValue());
        Optional<MasterData> existing = masterDataRepository.findByName(MASTER_DATA_NAME);
        if (existing.isPresent()) {
            MasterData masterData = existing.get();
            masterData.setValue(normalizedValue);
            masterData.setDescription(MASTER_DATA_DESCRIPTION);
            masterDataRepository.save(masterData);
        } else {
            uuidRetryExecutor.executeWithUuid(id -> {
                MasterData masterData = new MasterData();
                masterData.setId(id);
                masterData.setName(MASTER_DATA_NAME);
                masterData.setValue(normalizedValue);
                masterData.setDescription(MASTER_DATA_DESCRIPTION);
                return masterDataRepository.save(masterData);
            });
        }
        return getDashboard();
    }

    @Transactional
    public Optional<SemesterTransferTriggerViewModal> triggerAutomaticallyIfDue() {
        LocalDateTime now = LocalDateTime.now();
        Optional<AutoTriggerConfig> config = resolveAutoTriggerConfig(now);
        if (config.isEmpty()) {
            return Optional.empty();
        }

        AutoTriggerConfig autoTriggerConfig = config.get();
        if (now.isBefore(autoTriggerConfig.triggerAt())) {
            return Optional.empty();
        }

        synchronized (transferLock) {
            if (semesterTransferHistoryRepository.existsByTransferYear(autoTriggerConfig.transferYear())) {
                return Optional.empty();
            }

            SemesterTransferTriggerViewModal result = auditorContext.runAs(
                SYSTEM_ADMIN_USER_ID,
                () -> executeTransfer(autoTriggerConfig.transferYear(), now, SemesterTransferTriggerType.AUTOMATIC)
            );
            return Optional.of(result);
        }
    }

    private SemesterTransferTriggerViewModal executeTransfer(
        int transferYear,
        LocalDateTime now,
        SemesterTransferTriggerType triggerType
    ) {
        if (semesterTransferHistoryRepository.existsByTransferYear(transferYear)) {
            SemesterTransferHistory existing = semesterTransferHistoryRepository.findByTransferYear(transferYear)
                .orElse(null);
            String existingType = existing == null || existing.getTriggerType() == null
                ? "UNKNOWN"
                : existing.getTriggerType().name();
            throw new IllegalArgumentException("本年度已執行過學生升級轉換。year=" + transferYear + ", triggerType=" + existingType);
        }

        int transferredStudentCount = transferStudentsToNextGrade();
        SemesterTransferHistory history = uuidRetryExecutor.executeWithUuid(id -> {
            SemesterTransferHistory entity = new SemesterTransferHistory();
            entity.setId(id);
            entity.setTransferYear(transferYear);
            entity.setTriggerType(triggerType);
            entity.setTransferredStudentCount(transferredStudentCount);
            return semesterTransferHistoryRepository.save(entity);
        });

        return new SemesterTransferTriggerViewModal(
            history.getTransferYear(),
            history.getTriggerType(),
            history.getTransferredStudentCount(),
            history.getCreatedAt()
        );
    }

    private int transferStudentsToNextGrade() {
        List<GradeViewModal> grades = gradeService.listOrdered();
        Map<UUID, UUID> nextGradeByCurrentGradeId = buildNextGradeMap(grades);
        if (nextGradeByCurrentGradeId.isEmpty()) {
            return 0;
        }

        List<Student> students = studentRepository.findByGradeIdIn(nextGradeByCurrentGradeId.keySet());
        students.forEach(student -> student.setGradeId(nextGradeByCurrentGradeId.get(student.getGradeId())));
        studentRepository.saveAll(students);
        return students.size();
    }

    private Map<UUID, UUID> buildNextGradeMap(List<GradeViewModal> grades) {
        Map<UUID, UUID> nextGradeByCurrentGradeId = new HashMap<>();
        for (int i = 0; i < grades.size() - 1; i++) {
            GradeViewModal current = grades.get(i);
            GradeViewModal next = grades.get(i + 1);
            if (current.order() == null || next.order() == null) {
                continue;
            }
            if (next.order() == current.order() + 1) {
                nextGradeByCurrentGradeId.put(current.id(), next.id());
            }
        }
        return nextGradeByCurrentGradeId;
    }

    private String normalizeRecurringAutoTriggerValue(String rawValue) {
        try {
            LocalDateTime parsed = LocalDateTime.parse(rawValue.trim(), RECURRING_DATE_TIME_FORMATTER);
            return parsed.format(DateTimeFormatter.ofPattern("MM-dd'T'HH:mm"));
        } catch (Exception ex) {
            throw new IllegalArgumentException("自動轉換時間格式不正確，請重新選擇日期與時間。");
        }
    }

    private SemesterTransferTriggerViewModal toTriggerView(SemesterTransferHistory history) {
        return new SemesterTransferTriggerViewModal(
            history.getTransferYear(),
            history.getTriggerType(),
            history.getTransferredStudentCount(),
            history.getCreatedAt()
        );
    }

    private void requireHeadquarters() {
        boolean hasHeadquartersScope = DeptScopeContext.getDeptIds().stream()
            .anyMatch(deptId -> deptClosureRepository.findLevelByDeptId(deptId) == 1);
        if (!hasHeadquartersScope) {
            throw new SecurityException("學年轉換僅限總部操作。");
        }
    }

    private Optional<AutoTriggerConfig> resolveAutoTriggerConfig(LocalDateTime now) {
        return masterDataRepository.findByName(MASTER_DATA_NAME)
            .map(masterData -> masterData.getValue())
            .flatMap(value -> parseAutoTriggerConfig(value, now));
    }

    private Optional<AutoTriggerConfig> parseAutoTriggerConfig(String rawValue, LocalDateTime now) {
        try {
            LocalDateTime absoluteTriggerAt = LocalDateTime.parse(rawValue, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
            if (absoluteTriggerAt.getYear() != now.getYear()) {
                return Optional.empty();
            }
            return Optional.of(new AutoTriggerConfig(absoluteTriggerAt.getYear(), absoluteTriggerAt));
        } catch (Exception ignore) {
            // Try recurring month-day format below.
        }

        try {
            LocalDateTime recurringTriggerAt = LocalDateTime.parse(rawValue, RECURRING_DATE_TIME_FORMATTER)
                .withYear(now.getYear());
            return Optional.of(new AutoTriggerConfig(now.getYear(), recurringTriggerAt));
        } catch (Exception ex) {
            log.warn("Invalid {} master data value: {}", MASTER_DATA_NAME, rawValue, ex);
            return Optional.empty();
        }
    }

    private record AutoTriggerConfig(int transferYear, LocalDateTime triggerAt) {
    }
}
