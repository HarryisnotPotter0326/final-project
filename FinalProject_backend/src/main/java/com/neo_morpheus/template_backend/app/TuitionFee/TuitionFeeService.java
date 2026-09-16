package com.neo_morpheus.template_backend.app.TuitionFee;

import com.neo_morpheus.template_backend.app.Grade.GradeRepository;
import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
import com.neo_morpheus.template_backend.app.TeacherLevel.TeacherLevelRepository;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.TeacherLevelItem;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.TeachingMethod;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeCreateModal;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeUpdateModal;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeViewModal;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Mapper.TuitionFeeMapper;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.TuitionFee;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.TuitionFeeVersion;
import jakarta.persistence.EntityNotFoundException;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Collections;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

@Service
public class TuitionFeeService {

    private static final List<Integer> WEEK_COUNTS = List.of(1, 2, 3, 4);
    private static final Map<String, String> TEACHING_METHOD_GROUP_KEYS = Map.of(
        "一對一", "ps1",
        "一對二", "ps2"
    );
    private static final List<String> CONTENT_TEACHER_LEVEL_NAMES = List.of("個別指導", "專業指導");

    private final TuitionFeeRepository tuitionFeeRepository;
    private final TuitionFeeMapper tuitionFeeMapper;
    private final GradeRepository gradeRepository;
    private final TeachingMethodRepository teachingMethodRepository;
    private final TeacherLevelRepository teacherLevelRepository;
    private final TuitionFeeVersionRepository tuitionFeeVersionRepository;

    public TuitionFeeService(
        TuitionFeeRepository tuitionFeeRepository,
        TuitionFeeMapper tuitionFeeMapper,
        GradeRepository gradeRepository,
        TeachingMethodRepository teachingMethodRepository,
        TeacherLevelRepository teacherLevelRepository,
        TuitionFeeVersionRepository tuitionFeeVersionRepository
    ) {
        this.tuitionFeeRepository = tuitionFeeRepository;
        this.tuitionFeeMapper = tuitionFeeMapper;
        this.gradeRepository = gradeRepository;
        this.teachingMethodRepository = teachingMethodRepository;
        this.teacherLevelRepository = teacherLevelRepository;
        this.tuitionFeeVersionRepository = tuitionFeeVersionRepository;
    }

    @Transactional
    public TuitionFeeViewModal create(TuitionFeeCreateModal request) {
        try {
            ensureRefsExist(request.versionId(), request.gradeId(), request.teachingMethodId(), request.teacherLevelId());
            TuitionFee tuitionFee = tuitionFeeMapper.toEntity(request);
            tuitionFee.setId(UUID.randomUUID());
            TuitionFee saved = tuitionFeeRepository.save(tuitionFee);
            return toViewModalWithNames(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("學費設定建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("學費設定建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("學費設定建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public TuitionFeeViewModal get(UUID tuitionFeeId) {
        TuitionFee tuitionFee = findOrThrow(tuitionFeeId);
        return toViewModalWithNames(tuitionFee);
    }

    @Transactional
    public Page<TuitionFeeViewModal> list(
        UUID versionId,
        UUID gradeId,
        UUID teachingMethodId,
        UUID teacherLevelId,
        LocalDateTime createdAt,
        Pageable pageable
    ) {
        Specification<TuitionFee> spec = Specification.where(byVersionId(versionId))
            .and(byGradeId(gradeId))
            .and(byTeachingMethodId(teachingMethodId))
            .and(byTeacherLevelId(teacherLevelId))
            .and(byCreatedAt(createdAt));

        Page<TuitionFee> page = tuitionFeeRepository.findAll(spec, pageable);
        TuitionFeeNameLookup names = loadNames(page.getContent());
        return page.map(tuitionFee -> toViewModal(tuitionFee, names));
    }

    @Transactional
    public List<TuitionFeeViewModal> update(UUID tuitionFeeId, TuitionFeeUpdateModal request) {
        try {
            TuitionFee tuitionFee = findOrThrow(tuitionFeeId);
            List<TuitionFeeUpdateModal.TeacherLevelFeeUpdateModal> teacherLevelFees = request.teacherLevelFees();
            if (teacherLevelFees == null || teacherLevelFees.isEmpty()) {
                if (request.fee() == null) {
                    throw new IllegalArgumentException("fee 不可為空。");
                }
                tuitionFeeMapper.updateEntity(request, tuitionFee);
                TuitionFee saved = tuitionFeeRepository.save(tuitionFee);
                return List.of(toViewModalWithNames(saved));
            }

            List<TuitionFee> targets = new ArrayList<>();
            Set<UUID> requestedTeacherLevelIds = teacherLevelFees.stream()
                .map(TuitionFeeUpdateModal.TeacherLevelFeeUpdateModal::teacherLevelId)
                .collect(Collectors.toSet());
            if (requestedTeacherLevelIds.size() != teacherLevelFees.size()) {
                throw new IllegalArgumentException("teacherLevelFees 不可包含重複 teacherLevelId。");
            }

            for (TuitionFeeUpdateModal.TeacherLevelFeeUpdateModal item : teacherLevelFees) {
                if (!teacherLevelRepository.existsById(item.teacherLevelId())) {
                    throw new EntityNotFoundException("找不到教師級別，id=" + item.teacherLevelId());
                }
                TuitionFee target = tuitionFeeRepository.findByVersionIdAndGradeIdAndTeachingMethodIdAndTeacherLevelId(
                    tuitionFee.getVersionId(),
                    tuitionFee.getGradeId(),
                    tuitionFee.getTeachingMethodId(),
                    item.teacherLevelId()
                ).orElseThrow(() -> new EntityNotFoundException(
                    "找不到同組學費設定，versionId=" + tuitionFee.getVersionId()
                        + ", gradeId=" + tuitionFee.getGradeId()
                        + ", teachingMethodId=" + tuitionFee.getTeachingMethodId()
                        + ", teacherLevelId=" + item.teacherLevelId()
                ));
                target.setFee(item.fee());
                target.setComment(item.comment());
                targets.add(target);
            }

            List<TuitionFee> saved = tuitionFeeRepository.saveAll(targets);
            TuitionFeeNameLookup names = loadNames(saved);
            return saved.stream().map(item -> toViewModal(item, names)).toList();
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("學費設定更新失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("學費設定更新失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("學費設定更新失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public void delete(UUID tuitionFeeId) {
        TuitionFee tuitionFee = findOrThrow(tuitionFeeId);
        tuitionFeeRepository.delete(tuitionFee);
    }

    @Transactional
    public Map<String, Object> getContent(UUID versionId) {
        TuitionFeeVersion version = resolveContentVersion(versionId);
        List<Grade> grades = gradeRepository.findAllByOrderBySortOrderAsc();
        List<TeachingMethod> teachingMethods = teachingMethodRepository.findAll();
        List<TuitionFee> tuitionFees = tuitionFeeRepository.findByVersionId(version.getId());
        List<TeacherLevelItem> teacherLevels = resolveContentTeacherLevels(tuitionFees);
        Map<FeeKey, BigDecimal> fees = tuitionFees.stream()
            .collect(Collectors.toMap(
                tuitionFee -> new FeeKey(
                    tuitionFee.getGradeId(),
                    tuitionFee.getTeachingMethodId(),
                    tuitionFee.getTeacherLevelId()
                ),
                TuitionFee::getFee,
                (left, right) -> right
            ));
        Map<FeeKey, UUID> feeIds = tuitionFees.stream()
            .collect(Collectors.toMap(
                tuitionFee -> new FeeKey(
                    tuitionFee.getGradeId(),
                    tuitionFee.getTeachingMethodId(),
                    tuitionFee.getTeacherLevelId()
                ),
                TuitionFee::getId,
                (left, right) -> right
            ));
        List<TeacherLevelCombination> combinations = buildTeacherLevelCombinations(teacherLevels);

        Map<String, Object> content = new LinkedHashMap<>();
        content.put("ps1", new LinkedHashMap<String, Object>());
        content.put("ps2", new LinkedHashMap<String, Object>());

        Map<String, TeachingMethod> teachingMethodsByGroup = teachingMethods.stream()
            .filter(teachingMethod -> TEACHING_METHOD_GROUP_KEYS.containsKey(teachingMethod.getName()))
            .collect(Collectors.toMap(
                teachingMethod -> TEACHING_METHOD_GROUP_KEYS.get(teachingMethod.getName()),
                Function.identity(),
                (left, right) -> left,
                LinkedHashMap::new
            ));

        for (Map.Entry<String, TeachingMethod> entry : teachingMethodsByGroup.entrySet()) {
            String groupKey = entry.getKey();
            TeachingMethod teachingMethod = entry.getValue();
            @SuppressWarnings("unchecked")
            Map<String, Object> gradeContent = (Map<String, Object>) content.get(groupKey);
            for (Grade grade : grades) {
                Map<String, Object> gradeNode = new LinkedHashMap<>();
                Map<String, UUID> tuitionFeeIds = buildTuitionFeeIds(grade.getId(), teachingMethod.getId(), teacherLevels, feeIds);
                gradeNode.put("tuition_fee_id", tuitionFeeIds.size() == 1 ? tuitionFeeIds.values().iterator().next() : null);
                gradeNode.put("tuition_fee_ids", tuitionFeeIds);
                gradeNode.put("version_id", version.getId());
                gradeNode.put("grade_id", grade.getId());
                gradeNode.put("teaching_method_id", teachingMethod.getId());
                gradeNode.put("data", buildGradeMatrix(grade.getId(), teachingMethod.getId(), teacherLevels, combinations, fees));
                gradeContent.put(grade.getName(), gradeNode);
            }
        }

        return content;
    }

    private List<TeacherLevelItem> resolveContentTeacherLevels(List<TuitionFee> tuitionFees) {
        Set<UUID> usedTeacherLevelIds = tuitionFees.stream()
            .map(TuitionFee::getTeacherLevelId)
            .collect(Collectors.toSet());
        Map<String, TeacherLevelItem> byName = new LinkedHashMap<>();
        for (TeacherLevelItem teacherLevel : teacherLevelRepository.findAll()) {
            if (!CONTENT_TEACHER_LEVEL_NAMES.contains(teacherLevel.getName())) {
                continue;
            }
            TeacherLevelItem current = byName.get(teacherLevel.getName());
            if (current == null || (!usedTeacherLevelIds.contains(current.getId()) && usedTeacherLevelIds.contains(teacherLevel.getId()))) {
                byName.put(teacherLevel.getName(), teacherLevel);
            }
        }
        return CONTENT_TEACHER_LEVEL_NAMES.stream()
            .map(byName::get)
            .filter(java.util.Objects::nonNull)
            .toList();
    }

    private TuitionFeeVersion resolveContentVersion(UUID versionId) {
        return tuitionFeeVersionRepository.findById(versionId)
            .orElseThrow(() -> new EntityNotFoundException("找不到學費版本，id=" + versionId));
    }

    private Map<String, UUID> buildTuitionFeeIds(
        UUID gradeId,
        UUID teachingMethodId,
        List<TeacherLevelItem> teacherLevels,
        Map<FeeKey, UUID> feeIds
    ) {
        Map<String, UUID> result = new LinkedHashMap<>();
        for (TeacherLevelItem teacherLevel : teacherLevels) {
            UUID tuitionFeeId = feeIds.get(new FeeKey(gradeId, teachingMethodId, teacherLevel.getId()));
            if (tuitionFeeId != null) {
                result.put(teacherLevel.getName(), tuitionFeeId);
            }
        }
        return result;
    }

    private Map<String, Map<String, Object>> buildGradeMatrix(
        UUID gradeId,
        UUID teachingMethodId,
        List<TeacherLevelItem> teacherLevels,
        List<TeacherLevelCombination> combinations,
        Map<FeeKey, BigDecimal> fees
    ) {
        Map<String, Map<String, Object>> matrix = new LinkedHashMap<>();
        for (TeacherLevelCombination combination : combinations) {
            Map<String, Object> weekValues = new LinkedHashMap<>();
            for (Integer weekCount : WEEK_COUNTS) {
                weekValues.put("週" + toChineseNumber(weekCount) + "回", calculateWeekFee(
                    gradeId,
                    teachingMethodId,
                    teacherLevels,
                    combination,
                    fees,
                    weekCount
                ));
            }
            matrix.put(combination.label(), weekValues);
        }
        return matrix;
    }

    private Object calculateWeekFee(
        UUID gradeId,
        UUID teachingMethodId,
        List<TeacherLevelItem> teacherLevels,
        TeacherLevelCombination combination,
        Map<FeeKey, BigDecimal> fees,
        int weekCount
    ) {
        int baseTotal = combination.totalCount();
        if (baseTotal <= 0 || weekCount % baseTotal != 0) {
            return "-";
        }

        int multiplier = weekCount / baseTotal;
        BigDecimal total = BigDecimal.ZERO;
        for (TeacherLevelItem teacherLevel : teacherLevels) {
            int count = combination.counts().getOrDefault(teacherLevel.getId(), 0) * multiplier;
            if (count <= 0) {
                continue;
            }
            BigDecimal fee = fees.get(new FeeKey(gradeId, teachingMethodId, teacherLevel.getId()));
            if (fee == null) {
                return "-";
            }
            total = total.add(fee.multiply(BigDecimal.valueOf(count)));
        }

        BigDecimal discount = BigDecimal.valueOf((long) (weekCount - 1) * 100);
        return normalizeAmount(total.subtract(discount));
    }

    private List<TeacherLevelCombination> buildTeacherLevelCombinations(List<TeacherLevelItem> teacherLevels) {
        List<TeacherLevelCombination> combinations = new ArrayList<>();
        for (TeacherLevelItem teacherLevel : teacherLevels) {
            combinations.add(new TeacherLevelCombination(
                teacherLevel.getName(),
                Map.of(teacherLevel.getId(), 1),
                1
            ));
        }
        List<TeacherLevelCombination> mixedCombinations = new ArrayList<>();
        enumerateMixedCombinations(teacherLevels, 0, new LinkedHashMap<>(), mixedCombinations);
        mixedCombinations.sort(Comparator
            .comparingInt(TeacherLevelCombination::totalCount)
            .thenComparing((left, right) -> Integer.compare(primaryTeacherLevelCount(right, teacherLevels), primaryTeacherLevelCount(left, teacherLevels)))
            .thenComparing(TeacherLevelCombination::label));
        combinations.addAll(mixedCombinations);
        return combinations;
    }

    private void enumerateMixedCombinations(
        List<TeacherLevelItem> teacherLevels,
        int index,
        LinkedHashMap<UUID, Integer> current,
        List<TeacherLevelCombination> result
    ) {
        if (index == teacherLevels.size()) {
            int total = current.values().stream().mapToInt(Integer::intValue).sum();
            long usedLevels = current.values().stream().filter(value -> value > 0).count();
            if (total < 2 || total > 4 || usedLevels < 2 || gcd(current.values()) != 1) {
                return;
            }
            result.add(new TeacherLevelCombination(
                buildCombinationLabel(teacherLevels, current),
                new LinkedHashMap<>(current),
                total
            ));
            return;
        }

        TeacherLevelItem teacherLevel = teacherLevels.get(index);
        for (int count = 0; count <= 4; count++) {
            if (count > 0) {
                current.put(teacherLevel.getId(), count);
            } else {
                current.remove(teacherLevel.getId());
            }
            enumerateMixedCombinations(teacherLevels, index + 1, current, result);
        }
        current.remove(teacherLevel.getId());
    }

    private String buildCombinationLabel(List<TeacherLevelItem> teacherLevels, Map<UUID, Integer> counts) {
        List<String> parts = new ArrayList<>();
        boolean needsExplicitOne = counts.values().stream().anyMatch(count -> count != null && count > 1);
        for (TeacherLevelItem teacherLevel : teacherLevels) {
            int count = counts.getOrDefault(teacherLevel.getId(), 0);
            if (count <= 0) {
                continue;
            }
            String prefix = count == 1 && !needsExplicitOne ? "" : String.valueOf(count);
            parts.add(prefix + shortTeacherLevelName(teacherLevel.getName()));
        }
        return needsExplicitOne ? String.join(" &", parts) : String.join(" & ", parts);
    }

    private int primaryTeacherLevelCount(TeacherLevelCombination combination, List<TeacherLevelItem> teacherLevels) {
        if (teacherLevels.isEmpty()) {
            return 0;
        }
        return combination.counts().getOrDefault(teacherLevels.get(0).getId(), 0);
    }

    private int gcd(Collection<Integer> values) {
        int result = 0;
        for (Integer value : values) {
            if (value == null || value <= 0) {
                continue;
            }
            result = result == 0 ? value : gcd(result, value);
        }
        return result;
    }

    private int gcd(int left, int right) {
        int a = Math.abs(left);
        int b = Math.abs(right);
        while (b != 0) {
            int next = a % b;
            a = b;
            b = next;
        }
        return a;
    }

    private String shortTeacherLevelName(String name) {
        if ("個別指導".equals(name)) {
            return "個指";
        }
        if ("專業指導".equals(name)) {
            return "專指";
        }
        return name;
    }

    private int teacherLevelDisplayOrder(TeacherLevelItem teacherLevel) {
        if ("個別指導".equals(teacherLevel.getName())) {
            return 0;
        }
        if ("專業指導".equals(teacherLevel.getName())) {
            return 1;
        }
        return 100;
    }

    private String toChineseNumber(int value) {
        return switch (value) {
            case 1 -> "一";
            case 2 -> "二";
            case 3 -> "三";
            case 4 -> "四";
            default -> String.valueOf(value);
        };
    }

    private Object normalizeAmount(BigDecimal amount) {
        BigDecimal normalized = amount.stripTrailingZeros();
        if (normalized.scale() <= 0) {
            return normalized.longValueExact();
        }
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    private TuitionFee findOrThrow(UUID id) {
        return tuitionFeeRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("找不到學費設定，id=" + id));
    }

    private void ensureRefsExist(UUID versionId, UUID gradeId, UUID teachingMethodId, UUID teacherLevelId) {
        if (!tuitionFeeVersionRepository.existsById(versionId)) {
            throw new EntityNotFoundException("找不到學費版本，id=" + versionId);
        }
        if (!gradeRepository.existsById(gradeId)) {
            throw new EntityNotFoundException("找不到年級，id=" + gradeId);
        }
        if (!teachingMethodRepository.existsById(teachingMethodId)) {
            throw new EntityNotFoundException("找不到教學方式，id=" + teachingMethodId);
        }
        if (!teacherLevelRepository.existsById(teacherLevelId)) {
            throw new EntityNotFoundException("找不到教師級別，id=" + teacherLevelId);
        }
    }

    private Specification<TuitionFee> byVersionId(UUID versionId) {
        return (root, query, cb) ->
            versionId == null ? null : cb.equal(root.get("versionId"), versionId);
    }

    private Specification<TuitionFee> byGradeId(UUID gradeId) {
        return (root, query, cb) ->
            gradeId == null ? null : cb.equal(root.get("gradeId"), gradeId);
    }

    private Specification<TuitionFee> byTeachingMethodId(UUID teachingMethodId) {
        return (root, query, cb) ->
            teachingMethodId == null ? null : cb.equal(root.get("teachingMethodId"), teachingMethodId);
    }

    private Specification<TuitionFee> byTeacherLevelId(UUID teacherLevelId) {
        return (root, query, cb) ->
            teacherLevelId == null ? null : cb.equal(root.get("teacherLevelId"), teacherLevelId);
    }

    private Specification<TuitionFee> byCreatedAt(LocalDateTime createdAt) {
        return (root, query, cb) ->
            createdAt == null ? null : cb.greaterThanOrEqualTo(root.get("createdAt"), createdAt);
    }

    private TuitionFeeViewModal toViewModalWithNames(TuitionFee tuitionFee) {
        return toViewModal(tuitionFee, loadNames(Collections.singleton(tuitionFee)));
    }

    private TuitionFeeViewModal toViewModal(TuitionFee tuitionFee, TuitionFeeNameLookup names) {
        return new TuitionFeeViewModal(
            tuitionFee.getId(),
            tuitionFee.getVersionId(),
            names.versionNames().get(tuitionFee.getVersionId()),
            tuitionFee.getGradeId(),
            names.gradeNames().get(tuitionFee.getGradeId()),
            tuitionFee.getTeachingMethodId(),
            names.teachingMethodNames().get(tuitionFee.getTeachingMethodId()),
            tuitionFee.getTeacherLevelId(),
            names.teacherLevelNames().get(tuitionFee.getTeacherLevelId()),
            tuitionFee.getFee(),
            tuitionFee.getComment(),
            tuitionFee.getCreatedAt(),
            tuitionFee.getUpdatedAt()
        );
    }

    private TuitionFeeNameLookup loadNames(Collection<TuitionFee> tuitionFees) {
        Set<UUID> versionIds = extractIds(tuitionFees, TuitionFee::getVersionId);
        Set<UUID> gradeIds = extractIds(tuitionFees, TuitionFee::getGradeId);
        Set<UUID> teachingMethodIds = extractIds(tuitionFees, TuitionFee::getTeachingMethodId);
        Set<UUID> teacherLevelIds = extractIds(tuitionFees, TuitionFee::getTeacherLevelId);

        return new TuitionFeeNameLookup(
            tuitionFeeVersionRepository.findAllById(versionIds).stream()
                .collect(Collectors.toMap(TuitionFeeVersion::getId, TuitionFeeVersion::getName)),
            gradeRepository.findAllById(gradeIds).stream()
                .collect(Collectors.toMap(Grade::getId, Grade::getName)),
            teachingMethodRepository.findAllById(teachingMethodIds).stream()
                .collect(Collectors.toMap(TeachingMethod::getId, TeachingMethod::getName)),
            teacherLevelRepository.findAllById(teacherLevelIds).stream()
                .collect(Collectors.toMap(TeacherLevelItem::getId, TeacherLevelItem::getName))
        );
    }

    private Set<UUID> extractIds(Collection<TuitionFee> tuitionFees, Function<TuitionFee, UUID> extractor) {
        return tuitionFees.stream()
            .map(extractor)
            .collect(Collectors.toSet());
    }

    private record TuitionFeeNameLookup(
        Map<UUID, String> versionNames,
        Map<UUID, String> gradeNames,
        Map<UUID, String> teachingMethodNames,
        Map<UUID, String> teacherLevelNames
    ) {
    }

    private record FeeKey(UUID gradeId, UUID teachingMethodId, UUID teacherLevelId) {
    }

    private record TeacherLevelCombination(
        String label,
        Map<UUID, Integer> counts,
        int totalCount
    ) {
    }
}
