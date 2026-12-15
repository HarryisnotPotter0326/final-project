package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillHistory;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillHistoryItem;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillItem;
import com.neo_morpheus.template_backend.app.Bill.Domain.Refund.BillRefund;
import com.neo_morpheus.template_backend.app.Bill.Domain.Refund.BillRefundItem;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillCreateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillHistoryDetailViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillHistoryViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillItemModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillListViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillRefundCreateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillRefundOptionsViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillRefundOptionsViewModal.BillRefundItemOptionViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillRefundViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillRefundViewModal.BillRefundItemViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillStatViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillTuitionFeeCalculateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillTuitionFeeViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillUpdateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Mapper.BillMapper;
import com.neo_morpheus.template_backend.app.Curriculum.CurriculumMemberRepository;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Grade.GradeRepository;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.NumbersOfWeek;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.NumbersOfWeekRepository;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.Domain.StudentCourseBalance;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceRepository;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceService;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.TeacherLevelItem;
import com.neo_morpheus.template_backend.app.TeacherLevel.TeacherLevelRepository;
import com.neo_morpheus.template_backend.app.TeachingMethod.TeachingMethodService;
import com.neo_morpheus.template_backend.app.TuitionFee.TuitionFeeRepository;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.TuitionFeeVersionService;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.BusinessException;
import com.neo_morpheus.template_backend.common.ErrorCode;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.utils.SpecUtils;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.criteria.Predicate;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolationException;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.util.CellReference;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;

@Service
public class BillService {

    private static final String PARENT_PAYMENT_MESSAGE_TEMPLATE_NAME = "PARENT_PAYMENT_MESSAGE";
    private static final String CLASS_HOURS_MASTER_DATA_NAME = "CLASS_HOURS";
    private static final String AUTO_ADD_BILL_MASTER_DATA_NAME = "AUTO_ADD_BILL";
    private static final int HOURS_SCALE = 2;
    private static final BigDecimal AUTO_ADD_BILL_THRESHOLD_RATE = BigDecimal.valueOf(0.25);
    private static final BigDecimal TEACHER_COUNT_DISCOUNT_UNIT = BigDecimal.valueOf(100);
    private static final BigDecimal SUPPLEMENT_FEE_PER_MONTH = BigDecimal.valueOf(200);
    private static final DateTimeFormatter PARENT_MESSAGE_DATE_FORMATTER = DateTimeFormatter.ofPattern("M月d日");
    private static final DateTimeFormatter RECEIPT_DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyy/MM/dd");
    private static final DateTimeFormatter RECEIPT_ROC_DATE_FORMATTER = DateTimeFormatter.ofPattern("M/d");
    private static final DateTimeFormatter TUITION_CLEAR_DATE_FORMATTER = DateTimeFormatter.ofPattern("MM/dd");
    private static final String RECEIPT_TEMPLATE_PATH = "templates/file/receipt_file.xlsx";
    private static final String TUITION_FEE_TEMPLATE_PATH = "templates/file/tuition_fee.xlsm";
    private static final String TUITION_FEE_TEMPLATE_SHEET_NAME = "續班用";
    private static final int TUITION_FEE_BLOCK_ROW_OFFSET = 16;
    private static final int TUITION_FEE_BLOCK_COUNT = 3;
    private static final NavigableMap<Integer, BigDecimal> MONTH_DISCOUNT_RATES = new TreeMap<>(
        Map.of(
            3, BigDecimal.valueOf(0.95),
            6, BigDecimal.valueOf(0.9)
        )
    );
    // private static final List<Map<String, String>> TUITION_FEE_FILE_MAPPINGS = List.of(
    //     Map.of(
    //         "studentName", "B5", 
    //         "gradeName", "B7", 
    //         "tuitionFee", "B10",
    //         "discount", "F10",
    //         "proxyPayment", "B12",
    //         "depositPaid", "D12",
    //         "additionalTakeOff", "F12",
    //         "year", "J5",
    //         "date", "K5",
    //         "numberOfWeeks", "M5",
    //         "monthes", "N5",
    //         "numberOfClasses", "N6",
    //         "teacherMethod", "J8",
    //         "teacherLevels", "K8"

    //         )
    // );

    private final BillRepository billRepository;
    private final GradeRepository gradeRepository;
    private final MasterDataRepository masterDataRepository;
    private final StudentRepository studentRepository;
    private final SubjectService subjectService;
    private final TeachingMethodService teachingMethodService;
    private final TeacherLevelRepository teacherLevelRepository;
    private final TuitionFeeRepository tuitionFeeRepository;
    private final NumbersOfWeekRepository numbersOfWeekRepository;
    private final BillHistoryRepository billHistoryRepository;
    private final BillRefundRepository billRefundRepository;
    private final BillRefundItemRepository billRefundItemRepository;
    private final BillMapper billMapper;
    private final StudentCourseBalanceService studentCourseBalanceService;
    private final StudentCourseBalanceRepository studentCourseBalanceRepository;
    private final StudentClassBalanceLedgerService studentClassBalanceLedgerService;
    private final CurriculumMemberRepository curriculumMemberRepository;
    private final TuitionFeeVersionService tuitionFeeVersionService;
    private final UuidRetryExecutor uuidRetryExecutor;

    public BillService(
        BillRepository billRepository,
        GradeRepository gradeRepository,
        MasterDataRepository masterDataRepository,
        StudentRepository studentRepository,
        SubjectService subjectService,
        TeachingMethodService teachingMethodService,
        TeacherLevelRepository teacherLevelRepository,
        TuitionFeeRepository tuitionFeeRepository,
        NumbersOfWeekRepository numbersOfWeekRepository,
        BillHistoryRepository billHistoryRepository,
        BillRefundRepository billRefundRepository,
        BillRefundItemRepository billRefundItemRepository,
        BillMapper billMapper,
        StudentCourseBalanceService studentCourseBalanceService,
        StudentCourseBalanceRepository studentCourseBalanceRepository,
        StudentClassBalanceLedgerService studentClassBalanceLedgerService,
        CurriculumMemberRepository curriculumMemberRepository,
        TuitionFeeVersionService tuitionFeeVersionService,
        UuidRetryExecutor uuidRetryExecutor
    ) {
        this.billRepository = billRepository;
        this.gradeRepository = gradeRepository;
        this.masterDataRepository = masterDataRepository;
        this.studentRepository = studentRepository;
        this.subjectService = subjectService;
        this.teachingMethodService = teachingMethodService;
        this.teacherLevelRepository = teacherLevelRepository;
        this.tuitionFeeRepository = tuitionFeeRepository;
        this.numbersOfWeekRepository = numbersOfWeekRepository;
        this.billHistoryRepository = billHistoryRepository;
        this.billRefundRepository = billRefundRepository;
        this.billRefundItemRepository = billRefundItemRepository;
        this.billMapper = billMapper;
        this.studentCourseBalanceService = studentCourseBalanceService;
        this.studentCourseBalanceRepository = studentCourseBalanceRepository;
        this.studentClassBalanceLedgerService = studentClassBalanceLedgerService;
        this.curriculumMemberRepository = curriculumMemberRepository;
        this.tuitionFeeVersionService = tuitionFeeVersionService;
        this.uuidRetryExecutor = uuidRetryExecutor;
    }

    @Transactional
    public BillStatViewModal getStat() {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiredSoonDeadline = now.plusDays(3);

        long countOfNotPaid = countByStatusInDeptScope(manageableDeptIds, Bill.BillStatus.未繳費);
        long countOfExpiredSoon = countByStatusAndDeadlineBetweenInDeptScope(
            manageableDeptIds,
            Bill.BillStatus.未繳費,
            now,
            expiredSoonDeadline
        );
        long countOfExpired = countByStatusAndDeadlineBeforeInDeptScope(
            manageableDeptIds,
            Bill.BillStatus.未繳費,
            now
        );
        long countOfPaid = countByStatusInDeptScope(manageableDeptIds, Bill.BillStatus.已繳費);

        return new BillStatViewModal(
            countOfNotPaid,
            countOfExpiredSoon,
            countOfExpired,
            countOfPaid
        );
    }

    @Transactional
    public BillViewModal create(BillCreateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            return uuidRetryExecutor.executeWithUuid(id -> {
                Bill bill = billMapper.toEntity(request);
                bill.setId(id);
                Student student = findStudentOrThrowInScope(request.studentId(), manageableDeptIds);
                bill.setStudent(student);
                bill.setGrade(student.getGradeId());
                bill.setTuitionFeeVersionId(resolveAndApplyBillVersion(student));

                bill.replaceItems(billMapper.toBillItemsForCreate(request.billItems()));
                bill.setTotalFee(calculateTotalFee(bill));

                Bill savedBill = billRepository.save(bill);
                int version = snapshotHistory(savedBill);
                studentCourseBalanceService.syncForBill(null, savedBill);
                studentClassBalanceLedgerService.syncBillBalance(savedBill, version);
                return toViewModal(savedBill);
            });
        } catch (EntityNotFoundException | SecurityException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("帳單建立失敗：資料完整性衝突。", ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("帳單建立失敗：資料驗證不通過。", ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("帳單建立失敗：發生未預期錯誤。", ex);
        }
    }

    @Transactional
    public BillViewModal get(UUID id) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        return toViewModal(findOrThrowInScope(id, manageableDeptIds));
    }

    @Transactional
    public BillRefundOptionsViewModal getRefundOptions(UUID id) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        Bill bill = findOrThrowInScope(id, manageableDeptIds);
        if (bill.getStatus() != Bill.BillStatus.已繳費) {
            throw new IllegalArgumentException("只有已繳費帳單可以查詢退費課堂。id=" + id);
        }

        Student student = bill.getStudent();
        if (student == null || student.getId() == null) {
            throw new IllegalStateException("帳單缺少學生資料，無法查詢退費課堂。billId=" + id);
        }

        BigDecimal classHours = resolveClassHours();
        List<BillItem> billItems = bill.getItems() == null ? List.of() : bill.getItems();
        Map<UUID, BillItemBalance> billItemBalanceMap = inferBillItemBalances(student.getId(), classHours);
        Map<UUID, RefundedBillItemTotal> refundedByBillItem = loadRefundedByBillItem(billItems);
        Map<UUID, String> subjectNameMap = loadSubjectNameMap(billItems);
        Map<UUID, String> teachingMethodNameMap = loadTeachingMethodNameMap(billItems);

        List<BillRefundItemOptionViewModal> items = billItems.stream()
            .map(item -> toRefundOptionItem(
                item,
                billItemBalanceMap.getOrDefault(item.getId(), zeroBalance(item, classHours)),
                refundedByBillItem.getOrDefault(item.getId(), RefundedBillItemTotal.ZERO),
                classHours,
                subjectNameMap,
                teachingMethodNameMap
            ))
            .toList();

        return new BillRefundOptionsViewModal(
            bill.getId(),
            student.getId(),
            student.getName(),
            bill.getStatus(),
            classHours,
            items
        );
    }

    @Transactional
    public BillRefundViewModal refund(UUID id, BillRefundCreateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            Bill bill = findOrThrowInScope(id, manageableDeptIds);
            if (bill.getStatus() != Bill.BillStatus.已繳費) {
                throw new IllegalArgumentException("只有已繳費帳單可以退費。id=" + id);
            }

            Student student = bill.getStudent();
            if (student == null || student.getId() == null) {
                throw new IllegalStateException("帳單缺少學生資料，無法退費。billId=" + id);
            }

            BigDecimal classHours = resolveClassHours();
            Map<UUID, Integer> requestedCounts = mergeRefundCounts(request);
            Map<UUID, BillItem> billItemMap = mapBillItemsById(bill);
            Map<UUID, BillRefundItemOptionViewModal> optionMap = getRefundOptions(id).items().stream()
                .collect(java.util.stream.Collectors.toMap(
                    BillRefundItemOptionViewModal::billItemId,
                    option -> option,
                    (left, right) -> left,
                    LinkedHashMap::new
                ));

            return uuidRetryExecutor.executeWithUuid(refundId -> {
                BillRefund refund = new BillRefund();
                refund.setId(refundId);
                refund.setBillId(bill.getId());
                refund.setStudentId(student.getId());
                refund.setComment(request.comment());

                List<BillRefundItem> refundItems = new ArrayList<>();
                int totalClasses = 0;
                BigDecimal totalHours = BigDecimal.ZERO.setScale(HOURS_SCALE, RoundingMode.HALF_UP);
                BigDecimal totalAmount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

                for (Map.Entry<UUID, Integer> entry : requestedCounts.entrySet()) {
                    UUID billItemId = entry.getKey();
                    Integer count = entry.getValue();
                    BillItem billItem = billItemMap.get(billItemId);
                    BillRefundItemOptionViewModal option = optionMap.get(billItemId);
                    validateRefundRequestItem(billItemId, count, billItem, option);

                    BigDecimal refundHours = normalizeHours(classHours.multiply(BigDecimal.valueOf(count)));
                    BigDecimal refundAmount = calculateRefundAmount(billItem, count);

                    BillRefundItem refundItem = new BillRefundItem();
                    refundItem.setId(UUID.randomUUID());
                    refundItem.setBillItemId(billItemId);
                    refundItem.setSubjectId(billItem.getSubject());
                    refundItem.setTeachingMethodId(billItem.getTeachingMethod());
                    refundItem.setRefundClasses(count);
                    refundItem.setRefundHours(refundHours);
                    refundItem.setRefundAmount(refundAmount);
                    refundItems.add(refundItem);

                    totalClasses += count;
                    totalHours = normalizeHours(totalHours.add(refundHours));
                    totalAmount = normalizeMoney(totalAmount.add(refundAmount));
                }

                refund.setRefundTotalClasses(totalClasses);
                refund.setRefundTotalHours(totalHours);
                refund.setRefundTotalAmount(totalAmount);
                refund.replaceItems(refundItems);

                BillRefund saved = billRefundRepository.save(refund);
                studentCourseBalanceService.syncForBill(null, bill);
                studentClassBalanceLedgerService.syncRefundBalance(saved);
                return toRefundViewModal(saved);
            });
        } catch (EntityNotFoundException | SecurityException | IllegalArgumentException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("帳單退費失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("帳單退費失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("帳單退費失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public String getParentPaymentMessage(UUID id) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        Bill bill = findOrThrowInScope(id, manageableDeptIds);
        String template = masterDataRepository.findByName(PARENT_PAYMENT_MESSAGE_TEMPLATE_NAME)
            .map(masterData -> masterData.getValue())
            .orElseThrow(() -> new EntityNotFoundException(
                "找不到 Master data 模板，name=" + PARENT_PAYMENT_MESSAGE_TEMPLATE_NAME
            ));

        String date = bill.getPaymentDeadline() == null
            ? ""
            : bill.getPaymentDeadline().format(PARENT_MESSAGE_DATE_FORMATTER);
        String countOfClasses = String.valueOf(sumNumberOfClasses(bill));
        String fee = bill.getTotalFee() == null ? "0" : bill.getTotalFee().stripTrailingZeros().toPlainString();

        return template
            .replace("{{date}}", date)
            .replace("{{countOfClasses}}", countOfClasses)
            .replace("{{fee}}", fee);
    }

    @Transactional
    public void markDepartmentMessageSent(List<UUID> idList) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        List<Bill> bills = idList.stream()
            .map(id -> findOrThrowInScope(id, manageableDeptIds))
            .toList();

        bills.forEach(bill -> bill.setBranchNotified(true));
        billRepository.saveAll(bills);
    }

    @Transactional
    public void markParentMessageSent(List<UUID> idList) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        List<Bill> bills = idList.stream()
            .map(id -> findOrThrowInScope(id, manageableDeptIds))
            .toList();

        bills.forEach(this::requireBranchNotified);

        bills.forEach(bill -> bill.setParentNotified(true));
        billRepository.saveAll(bills);
    }

    @Transactional
    public byte[] exportTuitionFeeFile(List<UUID> idList) {
        if (idList == null || idList.isEmpty()) {
            throw new IllegalArgumentException("帳單 ID 清單不可為空。");
        }

        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        List<Bill> bills = idList.stream()
            .map(id -> findOrThrowInScope(id, manageableDeptIds))
            .toList();

        try (
            InputStream inputStream = new ClassPathResource(TUITION_FEE_TEMPLATE_PATH).getInputStream();
            XSSFWorkbook workbook = new XSSFWorkbook(inputStream);
            ByteArrayOutputStream outputStream = new ByteArrayOutputStream()
        ) {
            int templateSheetIndex = workbook.getSheetIndex(TUITION_FEE_TEMPLATE_SHEET_NAME);
            if (templateSheetIndex < 0) {
                throw new IllegalStateException("學費單模板缺少「續班用」工作表。");
            }

            Sheet templateSheet = workbook.getSheet(TUITION_FEE_TEMPLATE_SHEET_NAME);
            if (templateSheet == null) {
                throw new IllegalStateException("學費單模板無法讀取「續班用」工作表。");
            }

            int sheetCount = (bills.size() + TUITION_FEE_BLOCK_COUNT - 1) / TUITION_FEE_BLOCK_COUNT;
            for (int sheetGroupIndex = 0; sheetGroupIndex < sheetCount; sheetGroupIndex++) {
                Sheet sheet = sheetGroupIndex == 0
                    ? templateSheet
                    : workbook.cloneSheet(templateSheetIndex);

                int startIndex = sheetGroupIndex * TUITION_FEE_BLOCK_COUNT;
                int endIndex = Math.min(startIndex + TUITION_FEE_BLOCK_COUNT, bills.size());
                List<Bill> billsOnSheet = bills.subList(startIndex, endIndex);

                for (int blockIndex = 0; blockIndex < TUITION_FEE_BLOCK_COUNT; blockIndex++) {
                    int billIndex = startIndex + blockIndex;
                    int blockOffset = blockIndex * TUITION_FEE_BLOCK_ROW_OFFSET;
                    if (billIndex < endIndex) {
                        fillTuitionFeeBlock(sheet, buildTuitionFeeData(bills.get(billIndex)), blockOffset);
                    } else {
                        clearTuitionFeeBlock(sheet, blockOffset);
                    }
                }

                workbook.setSheetName(
                    workbook.getSheetIndex(sheet),
                    buildTuitionFeeSheetName(sheetGroupIndex + 1, billsOnSheet)
                );
            }

            workbook.write(outputStream);
            return outputStream.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("學費 Excel 匯出失敗。", ex);
        }
    }

    @Transactional
    public byte[] exportReceiptFile(List<UUID> idList) {
        if (idList == null || idList.isEmpty()) {
            throw new IllegalArgumentException("帳單 ID 清單不可為空。");
        }

        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        List<Bill> bills = idList.stream()
            .map(id -> findOrThrowInScope(id, manageableDeptIds))
            .toList();

        try (
            InputStream inputStream = new ClassPathResource(RECEIPT_TEMPLATE_PATH).getInputStream();
            XSSFWorkbook workbook = new XSSFWorkbook(inputStream);
            ByteArrayOutputStream outputStream = new ByteArrayOutputStream()
        ) {
            int templateSheetIndex = workbook.getSheetIndex("收據");
            if (templateSheetIndex < 0) {
                throw new IllegalStateException("收據模板缺少「收據」工作表。");
            }

            removeNonReceiptSheets(workbook);
            Sheet templateSheet = workbook.getSheet("收據");
            for (int index = 0; index < bills.size(); index++) {
                Sheet sheet = index == 0
                    ? templateSheet
                    : workbook.cloneSheet(workbook.getSheetIndex(templateSheet));
                workbook.setSheetName(workbook.getSheetIndex(sheet), buildReceiptSheetName(index + 1, bills.get(index)));
                fillReceiptSheet(sheet, buildReceiptData(bills.get(index)));
            }

            workbook.write(outputStream);
            markBillsPaidAfterReceiptExport(bills);
            return outputStream.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("收據 Excel 匯出失敗。", ex);
        }
    }

    private void markBillsPaidAfterReceiptExport(List<Bill> bills) {
        LocalDateTime paymentTime = LocalDateTime.now();

        for (Bill bill : bills) {
            if (bill.getStatus() == Bill.BillStatus.已繳費) {
                continue;
            }

            Bill previousBillSnapshot = copyBillSnapshot(bill);
            bill.setStatus(Bill.BillStatus.已繳費);
            if (bill.getPaymentTime() == null) {
                bill.setPaymentTime(paymentTime);
            }

            Bill savedBill = billRepository.save(bill);
            int version = snapshotHistory(savedBill);
            studentCourseBalanceService.syncForBill(previousBillSnapshot, savedBill);
            studentClassBalanceLedgerService.syncBillBalance(savedBill, version);
        }
    }

    @Transactional
    public List<BillHistoryViewModal> listStudentBillHistory(UUID studentId) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        findStudentOrThrowInScope(studentId, manageableDeptIds);
        return billHistoryRepository.findByStudentOrderByCreatedAtDesc(studentId).stream()
            .map(history -> new BillHistoryViewModal(
                history.getBillId(),
                history.getVersion(),
                history.getCreatedAt(),
                history.getTotalFee(),
                history.getComment()
            ))
            .toList();
    }

    @Transactional
    public BillHistoryDetailViewModal getHistory(UUID historyId, Integer version) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        findOrThrowInScope(historyId, manageableDeptIds);
        BillHistory.BillHistoryId id = new BillHistory.BillHistoryId(historyId, version);
        BillHistory history = billHistoryRepository.findById(id)
            .orElseThrow(() -> new EntityNotFoundException(
                "找不到帳單歷史，billId=" + historyId + ", version=" + version
            ));

        Student student = studentRepository.findById(history.getStudent()).orElse(null);
        UUID studentGradeId = history.getGrade();
        String studentGradeName = studentGradeId == null
            ? null
            : gradeRepository.findById(studentGradeId).map(g -> g.getName()).orElse(null);

        Map<UUID, String> subjectNameMap = loadHistorySubjectNameMap(history.getItems());
        Map<UUID, String> teachingMethodNameMap = loadHistoryTeachingMethodNameMap(history.getItems());

        List<BillHistoryDetailViewModal.BillItemHistoryViewModal> billItems = history.getItems() == null
            ? List.of()
            : history.getItems().stream()
                .map(item -> new BillHistoryDetailViewModal.BillItemHistoryViewModal(
                    item.getId(),
                    item.getSubject(),
                    subjectNameMap.get(item.getSubject()),
                    item.getTeachingMethod(),
                    teachingMethodNameMap.get(item.getTeachingMethod()),
                    item.getNumbersOfWeek(),
                    item.getTeacherLevel(),
                    item.getNumberOfClasses(),
                    item.getTuitionFee(),
                    item.getSupplementFee()
                ))
                .toList();

        int totalNumberOfClasses = billItems.stream()
            .map(BillHistoryDetailViewModal.BillItemHistoryViewModal::numberOfClasses)
            .filter(v -> v != null)
            .mapToInt(Integer::intValue)
            .sum();

        return new BillHistoryDetailViewModal(
            history.getBillId(),
            history.getVersion(),
            history.getStudent(),
            student != null ? student.getName() : null,
            studentGradeId,
            studentGradeName,
            history.getProxyPayment(),
            history.getDepositPaid(),
            history.getAddtionalTakeOff(),
            history.getTotalFee(),
            totalNumberOfClasses,
            history.getComment(),
            history.getCreatedAt(),
            billItems
        );
    }

    @org.springframework.transaction.annotation.Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Page<BillListViewModal> list(
        UUID studentId,
        UUID gradeId,
        UUID subjectId,
        Bill.BillStatus status,
        Boolean isExpired,
        Boolean isExpiredSoon,
        Boolean branchNotified,
        Boolean parentNotified,
        LocalDateTime paymentDeadlineFrom,
        LocalDateTime paymentDeadlineTo,
        String studentName,
        Pageable pageable
    ) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        Specification<Bill> spec = Specification.<Bill>where(SpecUtils.equal("status", status))
            .and(SpecUtils.equalNested("student.id", studentId))
            .and(SpecUtils.betweenInclusive("paymentDeadline", paymentDeadlineFrom, paymentDeadlineTo))
            .and(SpecUtils.equal("grade", gradeId))
            .and(SpecUtils.likeNested("student.name", studentName))
            .and(SpecUtils.equalNested("items.subject", subjectId))
            .and(SpecUtils.in("student.deptId", manageableDeptIds))
            .and(SpecUtils.equal("branchNotified", branchNotified))
            .and(SpecUtils.equal("parentNotified", parentNotified))
            .and(buildExpirationSpec(isExpired, isExpiredSoon));

        Sort sort = pageable.getSort();
        if (sort.getOrderFor("id") == null) {
            sort = sort.and(Sort.by("id"));
        }
        Pageable orderedPage = pageable.isPaged()
            ? PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), sort)
            : Pageable.unpaged(sort);

        // Page the bill rows in SQL before fetching their one-to-many items.
        Page<UUID> ids = billRepository.findAll(spec, orderedPage).map(Bill::getId);
        if (ids.isEmpty()) {
            return new PageImpl<>(List.of(), ids.getPageable(), ids.getTotalElements());
        }

        Map<UUID, Bill> bills = billRepository
            .findAllByIdInAndStudentDeptIdIn(ids.getContent(), manageableDeptIds).stream()
            .collect(Collectors.toMap(Bill::getId, Function.identity()));
        return ids.map(id -> toListViewModal(bills.get(id)));
    }

    @Transactional
    public List<SelectionView> listSelections() {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        return billRepository.findSelectionsByDeptIds(manageableDeptIds);
    }

    @Transactional
    public BillViewModal update(UUID id, BillUpdateModal request) {
        try {
            Set<UUID> manageableDeptIds = requireManageableDeptIds();
            Bill bill = findOrThrowInScope(id, manageableDeptIds);
            // 只檢查「未通知 → 已通知」；已標記的舊資料仍可修改其他欄位
            boolean markingParentNotified = Boolean.TRUE.equals(request.parentNotified())
                && !Boolean.TRUE.equals(bill.getParentNotified());
            if (markingParentNotified) {
                requireBranchNotified(bill);
            }

            Bill previousBillSnapshot = copyBillSnapshot(bill);
            UUID originalStudentId = bill.getStudent() != null ? bill.getStudent().getId() : null;
            billMapper.updateEntity(request, bill);
            if (request.studentId() != null) {
                Student student = findStudentOrThrowInScope(request.studentId(), manageableDeptIds);
                bill.setStudent(student);
                if (!student.getId().equals(originalStudentId)) {
                    bill.setGrade(student.getGradeId());
                }
                bill.setTuitionFeeVersionId(resolveAndApplyBillVersion(student));
            }

            if (request.billItems() != null) {
                bill.replaceItems(billMapper.toBillItems(request.billItems()));
            }

            applyBillStatusUpdate(bill, request.status());
            if (request.parentNotified() != null) {
                bill.setParentNotified(request.parentNotified());
            }

            bill.setTotalFee(calculateTotalFee(bill));
            Bill savedBill = billRepository.save(bill);

            int version = snapshotHistory(savedBill);
            studentCourseBalanceService.syncForBill(previousBillSnapshot, savedBill);
            studentClassBalanceLedgerService.syncBillBalance(savedBill, version);
            return toViewModal(savedBill);
        } catch (EntityNotFoundException | SecurityException | BusinessException ex) {
            throw ex;
        } catch (DataIntegrityViolationException ex) {
            throw new DataIntegrityViolationException("帳單更新失敗：資料完整性衝突。id=" + id, ex);
        } catch (ConstraintViolationException ex) {
            throw new ConstraintViolationException("帳單更新失敗：資料驗證不通過。id=" + id, ex.getConstraintViolations());
        } catch (Exception ex) {
            throw new RuntimeException("帳單更新失敗：發生未預期錯誤。id=" + id, ex);
        }
    }

    @Transactional
    public void delete(UUID id) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        Bill bill = findOrThrowInScope(id, manageableDeptIds);
        int nextVersion = resolveNextHistoryVersion(bill.getId());
        studentCourseBalanceService.reverseForBill(bill);
        studentClassBalanceLedgerService.reverseBillBalance(bill, nextVersion);
        billRepository.delete(bill);
    }

    @Transactional
    public BillTuitionFeeViewModal calculateTuitionFee(BillTuitionFeeCalculateModal request) {
        Set<UUID> manageableDeptIds = requireManageableDeptIds();
        Student student = findStudentOrThrowInScope(request.studentId(), manageableDeptIds);
        UUID gradeId = student.getGradeId();
        if (gradeId == null) {
            throw new EntityNotFoundException("學生未綁定年級，studentId=" + request.studentId());
        }

        Map<UUID, Integer> teacherLevels = request.teacherLevel();
        if (teacherLevels.isEmpty()) {
            throw new IllegalArgumentException("teacherLevel 不可為空。");
        }

        NumbersOfWeek numbersOfWeek = numbersOfWeekRepository.findById(request.numbersOfWeekId())
            .orElseThrow(() -> new EntityNotFoundException("找不到每週回數，id=" + request.numbersOfWeekId()));
        int numberOfWeeks;
        try {
            numberOfWeeks = Integer.parseInt(numbersOfWeek.getValue());
        } catch (NumberFormatException ex) {
            throw new IllegalStateException("numbers_of_week.value 不是有效數字，id=" + request.numbersOfWeekId(), ex);
        }
        if (numberOfWeeks <= 0) {
            throw new IllegalStateException("numbers_of_week.value 必須大於 0，id=" + request.numbersOfWeekId());
        }

        BigDecimal tuitionFee = BigDecimal.ZERO;
        int totalCount = 0;
        for (Map.Entry<UUID, Integer> entry : teacherLevels.entrySet()) {
            UUID teacherLevelId = entry.getKey();
            Integer count = entry.getValue();
            if (count == null || count <= 0) {
                continue;
            }

            UUID tuitionFeeVersionId = resolveAndApplyBillVersion(student);
            BigDecimal unitFee = tuitionFeeRepository.findByVersionIdAndGradeIdAndTeachingMethodIdAndTeacherLevelId(
                    tuitionFeeVersionId,
                    gradeId,
                    request.teachingMethodId(),
                    teacherLevelId
                )
                .orElseThrow(() -> new EntityNotFoundException(
                    "找不到學費設定，versionId=" + tuitionFeeVersionId
                        + ", gradeId=" + gradeId
                        + ", teachingMethodId=" + request.teachingMethodId()
                        + ", teacherLevelId=" + teacherLevelId
                ))
                .getFee();

            tuitionFee = tuitionFee.add(unitFee.multiply(BigDecimal.valueOf(count)));
            totalCount += count;
        }

        if (totalCount <= 0) {
            throw new IllegalArgumentException("teacherLevel 的次數總和必須大於 0。");
        }

        BigDecimal discount = TEACHER_COUNT_DISCOUNT_UNIT.multiply(BigDecimal.valueOf(totalCount - 1L));
        tuitionFee = tuitionFee.subtract(discount);

        BigDecimal months = BigDecimal.valueOf(request.numberOfClasses())
            .divide(BigDecimal.valueOf(numberOfWeeks), 2, java.math.RoundingMode.HALF_UP)
            .divide(BigDecimal.valueOf(4), 2, java.math.RoundingMode.HALF_UP);

        BigDecimal monthsDiscountRate = resolveMonthsDiscountRate(months);

        tuitionFee = tuitionFee.multiply(months).multiply(monthsDiscountRate).stripTrailingZeros();

        BigDecimal supplementFee = months
            .multiply(SUPPLEMENT_FEE_PER_MONTH)
            .stripTrailingZeros();

        return new BillTuitionFeeViewModal(tuitionFee, supplementFee);
    }

    @Transactional
    public AutoBillRunResult triggerAutoAddBills() {
        return triggerAutoAddBills(null);
    }

    @Transactional
    public AutoBillRunResult triggerAutoAddBillsInCurrentDeptScope() {
        return triggerAutoAddBills(requireManageableDeptIds());
    }

    private AutoBillRunResult triggerAutoAddBills(Set<UUID> manageableDeptIds) {
        if (!isAutoAddBillEnabled()) {
            return new AutoBillRunResult(false, 0, 0, List.of("AUTO_ADD_BILL is disabled."));
        }

        BigDecimal zero = BigDecimal.ZERO.setScale(HOURS_SCALE, RoundingMode.HALF_UP);
        List<StudentCourseBalance> candidates = manageableDeptIds == null
            ? studentCourseBalanceRepository.findAutoBillCandidates(zero, AUTO_ADD_BILL_THRESHOLD_RATE)
            : studentCourseBalanceRepository.findAutoBillCandidatesByDeptIds(manageableDeptIds, zero, AUTO_ADD_BILL_THRESHOLD_RATE);
        int createdCount = 0;
        int skippedCount = 0;
        List<String> messages = new ArrayList<>();

        for (StudentCourseBalance candidate : candidates) {
            try {
                if (billRepository.existsByStudentAndStatusAndCourseType(
                    candidate.getStudentId(),
                    Bill.BillStatus.未繳費,
                    candidate.getSubjectId(),
                    candidate.getTeachingMethodId()
                )) {
                    skippedCount++;
                    continue;
                }

                Student student = studentRepository.findById(candidate.getStudentId())
                    .orElseThrow(() -> new EntityNotFoundException("找不到學生，id=" + candidate.getStudentId()));
                BillItem previousItem = findLatestPaidBillItem(
                    candidate.getStudentId(),
                    candidate.getSubjectId(),
                    candidate.getTeachingMethodId()
                );
                if (previousItem == null) {
                    skippedCount++;
                    messages.add("找不到前一筆已繳費 bill item，studentId=" + candidate.getStudentId()
                        + ", subjectId=" + candidate.getSubjectId()
                        + ", teachingMethodId=" + candidate.getTeachingMethodId());
                    continue;
                }

                BillItemModal item = buildAutoBillItem(student, candidate, previousItem);
                createSystemBill(new BillCreateModal(
                    candidate.getStudentId(),
                    BigDecimal.ZERO,
                    BigDecimal.ZERO,
                    BigDecimal.ZERO,
                    "AUTO_ADD_BILL",
                    List.of(item)
                ));
                createdCount++;
            } catch (Exception ex) {
                skippedCount++;
                messages.add("自動建立 bill 失敗，studentId=" + candidate.getStudentId() + ": " + ex.getMessage());
            }
        }

        return new AutoBillRunResult(true, createdCount, skippedCount, messages);
    }

    private BillViewModal createSystemBill(BillCreateModal request) {
        return uuidRetryExecutor.executeWithUuid(id -> {
            Bill bill = billMapper.toEntity(request);
            bill.setId(id);
            Student student = studentRepository.findById(request.studentId())
                .orElseThrow(() -> new EntityNotFoundException("找不到學生，id=" + request.studentId()));
            bill.setStudent(student);
            bill.setGrade(student.getGradeId());
            bill.setTuitionFeeVersionId(resolveAndApplyBillVersion(student));
            bill.replaceItems(billMapper.toBillItemsForCreate(request.billItems()));
            bill.setTotalFee(calculateTotalFee(bill));

            Bill savedBill = billRepository.save(bill);
            int version = snapshotHistory(savedBill);
            studentCourseBalanceService.syncForBill(null, savedBill);
            studentClassBalanceLedgerService.syncBillBalance(savedBill, version);
            return toViewModal(savedBill);
        });
    }

    private BillItemModal buildAutoBillItem(Student student, StudentCourseBalance candidate, BillItem previousItem) {
        Integer numberOfClasses = previousItem.getNumberOfClasses();
        if (numberOfClasses == null || numberOfClasses <= 0) {
            throw new IllegalStateException("前一筆 bill item 堂數無效，billItemId=" + previousItem.getId());
        }

        UUID numbersOfWeekId = candidate.getLatestNumbersOfWeekId() == null
            ? previousItem.getNumbersOfWeek()
            : candidate.getLatestNumbersOfWeekId();
        TuitionFeeCalculation calculation = calculateTuitionFeeFor(
            student,
            candidate.getTeachingMethodId(),
            numbersOfWeekId,
            previousItem.getTeacherLevel(),
            numberOfClasses
        );

        return new BillItemModal(
            candidate.getSubjectId(),
            candidate.getTeachingMethodId(),
            numbersOfWeekId,
            previousItem.getTeacherLevel(),
            numberOfClasses,
            calculation.tuitionFee(),
            calculation.supplementFee()
        );
    }

    private BillItem findLatestPaidBillItem(UUID studentId, UUID subjectId, UUID teachingMethodId) {
        return billRepository.findByStudentIdAndStatus(studentId, Bill.BillStatus.已繳費).stream()
            .sorted(Comparator.comparing(Bill::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())).reversed())
            .flatMap(bill -> bill.getItems() == null ? java.util.stream.Stream.empty() : bill.getItems().stream())
            .filter(item -> subjectId.equals(item.getSubject()) && teachingMethodId.equals(item.getTeachingMethod()))
            .findFirst()
            .orElse(null);
    }

    private boolean isAutoAddBillEnabled() {
        return masterDataRepository.findByName(AUTO_ADD_BILL_MASTER_DATA_NAME)
            .map(masterData -> String.valueOf(masterData.getValue()).trim())
            .map(value -> "true".equalsIgnoreCase(value) || "1".equals(value) || "yes".equalsIgnoreCase(value))
            .orElse(false);
    }

    private UUID resolveAndApplyBillVersion(Student student) {
        UUID versionId = tuitionFeeVersionService.resolveBillVersion(student);
        if (versionId == null) {
            throw new EntityNotFoundException("學生尚未綁定學費版本。");
        }
        return versionId;
    }

    private TuitionFeeCalculation calculateTuitionFeeFor(
        Student student,
        UUID teachingMethodId,
        UUID numbersOfWeekId,
        Map<UUID, Integer> teacherLevels,
        Integer numberOfClasses
    ) {
        UUID gradeId = student.getGradeId();
        if (gradeId == null) {
            throw new EntityNotFoundException("學生未綁定年級，studentId=" + student.getId());
        }
        if (teacherLevels == null || teacherLevels.isEmpty()) {
            throw new IllegalArgumentException("teacherLevel 不可為空。");
        }

        NumbersOfWeek numbersOfWeek = numbersOfWeekRepository.findById(numbersOfWeekId)
            .orElseThrow(() -> new EntityNotFoundException("找不到每週回數，id=" + numbersOfWeekId));
        int numberOfWeeks;
        try {
            numberOfWeeks = Integer.parseInt(numbersOfWeek.getValue());
        } catch (NumberFormatException ex) {
            throw new IllegalStateException("numbers_of_week.value 不是有效數字，id=" + numbersOfWeekId, ex);
        }
        if (numberOfWeeks <= 0) {
            throw new IllegalStateException("numbers_of_week.value 必須大於 0，id=" + numbersOfWeekId);
        }

        UUID tuitionFeeVersionId = resolveAndApplyBillVersion(student);
        BigDecimal tuitionFee = BigDecimal.ZERO;
        int totalCount = 0;
        for (Map.Entry<UUID, Integer> entry : teacherLevels.entrySet()) {
            UUID teacherLevelId = entry.getKey();
            Integer count = entry.getValue();
            if (count == null || count <= 0) {
                continue;
            }

            BigDecimal unitFee = tuitionFeeRepository.findByVersionIdAndGradeIdAndTeachingMethodIdAndTeacherLevelId(
                    tuitionFeeVersionId,
                    gradeId,
                    teachingMethodId,
                    teacherLevelId
                )
                .orElseThrow(() -> new EntityNotFoundException(
                    "找不到學費設定，versionId=" + tuitionFeeVersionId
                        + ", gradeId=" + gradeId
                        + ", teachingMethodId=" + teachingMethodId
                        + ", teacherLevelId=" + teacherLevelId
                ))
                .getFee();

            tuitionFee = tuitionFee.add(unitFee.multiply(BigDecimal.valueOf(count)));
            totalCount += count;
        }

        if (totalCount <= 0) {
            throw new IllegalArgumentException("teacherLevel 的次數總和必須大於 0。");
        }

        BigDecimal discount = TEACHER_COUNT_DISCOUNT_UNIT.multiply(BigDecimal.valueOf(totalCount - 1L));
        tuitionFee = tuitionFee.subtract(discount);

        BigDecimal months = BigDecimal.valueOf(numberOfClasses)
            .divide(BigDecimal.valueOf(numberOfWeeks), 2, RoundingMode.HALF_UP)
            .divide(BigDecimal.valueOf(4), 2, RoundingMode.HALF_UP);

        BigDecimal monthsDiscountRate = resolveMonthsDiscountRate(months);
        tuitionFee = tuitionFee.multiply(months).multiply(monthsDiscountRate).stripTrailingZeros();
        BigDecimal supplementFee = months.multiply(SUPPLEMENT_FEE_PER_MONTH).stripTrailingZeros();

        return new TuitionFeeCalculation(tuitionFee, supplementFee);
    }

    private Map<UUID, BillItemBalance> inferBillItemBalances(UUID studentId, BigDecimal classHours) {
        Map<CourseBalanceKey, List<BillItemLot>> lotsByKey = new HashMap<>();
        for (Bill paidBill : billRepository.findByStudentIdAndStatus(studentId, Bill.BillStatus.已繳費)) {
            if (paidBill.getItems() == null || paidBill.getItems().isEmpty()) {
                continue;
            }
            for (BillItem item : paidBill.getItems()) {
                if (!isBalanceTrackable(item)) {
                    continue;
                }

                CourseBalanceKey key = new CourseBalanceKey(item.getSubject(), item.getTeachingMethod());
                lotsByKey.computeIfAbsent(key, ignored -> new ArrayList<>())
                    .add(new BillItemLot(
                        item.getId(),
                        paidBill.getId(),
                        paidBill.getCreatedAt(),
                        normalizeHours(classHours.multiply(BigDecimal.valueOf(item.getNumberOfClasses())))
                    ));
            }
        }

        Map<UUID, BillItemBalance> balances = new HashMap<>();
        for (Map.Entry<CourseBalanceKey, List<BillItemLot>> entry : lotsByKey.entrySet()) {
            List<BillItemLot> lots = entry.getValue();
            lots.sort(Comparator
                .comparing(BillItemLot::createdAt, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(BillItemLot::billId, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(BillItemLot::billItemId, Comparator.nullsLast(Comparator.naturalOrder())));

            BigDecimal remainingConsumedHours = loadConsumedHours(studentId, entry.getKey());
            for (BillItemLot lot : lots) {
                BigDecimal consumedHours = min(remainingConsumedHours, lot.purchasedHours());
                BigDecimal remainingHours = normalizeHours(lot.purchasedHours().subtract(consumedHours));
                balances.put(lot.billItemId(), new BillItemBalance(lot.purchasedHours(), consumedHours, remainingHours));
                remainingConsumedHours = normalizeHours(remainingConsumedHours.subtract(consumedHours));
            }
        }

        return balances;
    }

    private BigDecimal loadConsumedHours(UUID studentId, CourseBalanceKey key) {
        return studentCourseBalanceRepository.findByStudentIdAndSubjectIdAndTeachingMethodId(
                studentId,
                key.subjectId(),
                key.teachingMethodId()
            )
            .map(StudentCourseBalance::getConsumedHours)
            .map(this::normalizeHours)
            .orElse(BigDecimal.ZERO.setScale(HOURS_SCALE, RoundingMode.HALF_UP));
    }

    private Map<UUID, RefundedBillItemTotal> loadRefundedByBillItem(List<BillItem> billItems) {
        if (billItems == null || billItems.isEmpty()) {
            return Map.of();
        }

        Set<UUID> billItemIds = billItems.stream()
            .map(BillItem::getId)
            .filter(id -> id != null)
            .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));
        if (billItemIds.isEmpty()) {
            return Map.of();
        }

        Map<UUID, RefundedBillItemTotal> result = new HashMap<>();
        for (BillRefundItem item : billRefundItemRepository.findByBillItemIdIn(billItemIds)) {
            result.merge(
                item.getBillItemId(),
                new RefundedBillItemTotal(
                    item.getRefundClasses(),
                    normalizeHours(item.getRefundHours())
                ),
                RefundedBillItemTotal::add
            );
        }
        return result;
    }

    private BillRefundItemOptionViewModal toRefundOptionItem(
        BillItem item,
        BillItemBalance balance,
        RefundedBillItemTotal refunded,
        BigDecimal classHours,
        Map<UUID, String> subjectNameMap,
        Map<UUID, String> teachingMethodNameMap
    ) {
        BigDecimal remainingHours = normalizeHours(balance.remainingHours().subtract(refunded.refundHours()));
        if (remainingHours.compareTo(BigDecimal.ZERO) < 0) {
            remainingHours = BigDecimal.ZERO.setScale(HOURS_SCALE, RoundingMode.HALF_UP);
        }

        return new BillRefundItemOptionViewModal(
            item.getId(),
            item.getSubject(),
            subjectNameMap.get(item.getSubject()),
            item.getTeachingMethod(),
            teachingMethodNameMap.get(item.getTeachingMethod()),
            item.getNumbersOfWeek(),
            item.getTeacherLevel(),
            item.getNumberOfClasses(),
            balance.purchasedHours(),
            balance.consumedHours(),
            refunded.refundClasses(),
            refunded.refundHours(),
            remainingHours,
            toRefundableClasses(remainingHours, classHours)
        );
    }

    private Map<UUID, Integer> mergeRefundCounts(BillRefundCreateModal request) {
        if (request == null || request.items() == null || request.items().isEmpty()) {
            throw new IllegalArgumentException("退費項目不可為空。");
        }

        Map<UUID, Integer> result = new LinkedHashMap<>();
        for (BillRefundCreateModal.BillRefundItemCreateModal item : request.items()) {
            if (item.billItemId() == null) {
                throw new IllegalArgumentException("billItemId 不可為空。");
            }
            if (item.count() == null || item.count() <= 0) {
                throw new IllegalArgumentException("退費堂數必須大於 0。billItemId=" + item.billItemId());
            }
            result.merge(item.billItemId(), item.count(), Integer::sum);
        }
        return result;
    }

    private Map<UUID, BillItem> mapBillItemsById(Bill bill) {
        if (bill.getItems() == null || bill.getItems().isEmpty()) {
            return Map.of();
        }
        return bill.getItems().stream()
            .filter(item -> item.getId() != null)
            .collect(java.util.stream.Collectors.toMap(
                BillItem::getId,
                item -> item,
                (left, right) -> left,
                LinkedHashMap::new
            ));
    }

    private void validateRefundRequestItem(
        UUID billItemId,
        Integer count,
        BillItem billItem,
        BillRefundItemOptionViewModal option
    ) {
        if (billItem == null || option == null) {
            throw new IllegalArgumentException("退費項目不屬於此帳單。billItemId=" + billItemId);
        }
        if (count > option.refundableClasses()) {
            throw new IllegalArgumentException(
                "退費堂數不可大於可退堂數。billItemId=" + billItemId
                    + ", requested=" + count
                    + ", refundable=" + option.refundableClasses()
            );
        }
        if (billItem.getNumberOfClasses() == null || billItem.getNumberOfClasses() <= 0) {
            throw new IllegalArgumentException("帳單項目堂數必須大於 0。billItemId=" + billItemId);
        }
    }

    private BigDecimal calculateRefundAmount(BillItem billItem, Integer refundClasses) {
        BigDecimal itemFee = safe(billItem.getTuitionFee()).add(safe(billItem.getSupplementFee()));
        return normalizeMoney(itemFee
            .multiply(BigDecimal.valueOf(refundClasses))
            .divide(BigDecimal.valueOf(billItem.getNumberOfClasses()), 2, RoundingMode.HALF_UP));
    }

    private BigDecimal normalizeMoney(BigDecimal value) {
        BigDecimal normalized = value == null ? BigDecimal.ZERO : value;
        return normalized.setScale(2, RoundingMode.HALF_UP);
    }

    private BillRefundViewModal toRefundViewModal(BillRefund refund) {
        List<BillRefundItemViewModal> items = refund.getItems() == null
            ? List.of()
            : refund.getItems().stream()
                .map(item -> new BillRefundItemViewModal(
                    item.getId(),
                    item.getBillItemId(),
                    item.getSubjectId(),
                    item.getTeachingMethodId(),
                    item.getRefundClasses(),
                    item.getRefundHours(),
                    item.getRefundAmount()
                ))
                .toList();

        return new BillRefundViewModal(
            refund.getId(),
            refund.getBillId(),
            refund.getStudentId(),
            refund.getRefundTotalClasses(),
            refund.getRefundTotalHours(),
            refund.getRefundTotalAmount(),
            refund.getComment(),
            items
        );
    }

    private BillItemBalance zeroBalance(BillItem item, BigDecimal classHours) {
        BigDecimal purchasedHours = item.getNumberOfClasses() == null
            ? BigDecimal.ZERO
            : normalizeHours(classHours.multiply(BigDecimal.valueOf(item.getNumberOfClasses())));
        return new BillItemBalance(purchasedHours, purchasedHours, BigDecimal.ZERO.setScale(HOURS_SCALE, RoundingMode.HALF_UP));
    }

    private boolean isBalanceTrackable(BillItem item) {
        return item != null
            && item.getId() != null
            && item.getSubject() != null
            && item.getTeachingMethod() != null
            && item.getNumberOfClasses() != null
            && item.getNumberOfClasses() > 0;
    }

    private Integer toRefundableClasses(BigDecimal remainingHours, BigDecimal classHours) {
        if (remainingHours == null || classHours == null || classHours.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        return remainingHours.divide(classHours, 0, RoundingMode.DOWN).intValue();
    }

    private BigDecimal resolveClassHours() {
        String rawValue = masterDataRepository.findByName(CLASS_HOURS_MASTER_DATA_NAME)
            .map(masterData -> masterData.getValue())
            .orElseThrow(() -> new EntityNotFoundException("找不到 Master data，name=" + CLASS_HOURS_MASTER_DATA_NAME));

        try {
            BigDecimal classHours = new BigDecimal(rawValue);
            if (classHours.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalStateException("CLASS_HOURS 必須大於 0，目前值為 " + rawValue);
            }
            return normalizeHours(classHours);
        } catch (NumberFormatException ex) {
            throw new IllegalStateException("CLASS_HOURS 不是有效數字，目前值為 " + rawValue, ex);
        }
    }

    private BigDecimal normalizeHours(BigDecimal value) {
        BigDecimal normalized = value == null ? BigDecimal.ZERO : value;
        return normalized.setScale(HOURS_SCALE, RoundingMode.HALF_UP);
    }

    private BigDecimal min(BigDecimal left, BigDecimal right) {
        return left.compareTo(right) <= 0 ? left : right;
    }

    private Bill findOrThrowInScope(UUID id, Set<UUID> manageableDeptIds) {
        return billRepository.findByIdAndStudentDeptIdIn(id, manageableDeptIds)
            .orElseThrow(() -> new SecurityException("無權限存取此帳單資料。id=" + id));
    }

    private Student findStudentOrThrowInScope(UUID studentId, Set<UUID> manageableDeptIds) {
        return studentRepository.findByIdAndDeptIdIn(studentId, manageableDeptIds)
            .orElseThrow(() -> {
                boolean exists = studentRepository.existsById(studentId);
                if (!exists) {
                    return new EntityNotFoundException("找不到學生，id=" + studentId);
                }
                return new SecurityException("無權限操作此學生資料。studentId=" + studentId);
            });
    }

    // 家長通知需先完成分部通知；違反時回應 400，而非 500
    private void requireBranchNotified(Bill bill) {
        if (!Boolean.TRUE.equals(bill.getBranchNotified())) {
            throw new BusinessException(
                ErrorCode.INVALID_PARAMETER,
                "繳費單尚未通知分部，無法通知家長。id=" + bill.getId()
            );
        }
    }

    private Set<UUID> requireManageableDeptIds() {
        Set<UUID> manageableDeptIds = DeptScopeContext.getDeptIds();
        if (manageableDeptIds.isEmpty()) {
            throw new SecurityException("目前角色沒有可管理的分部。");
        }
        return manageableDeptIds;
    }

    private long countByStatusInDeptScope(Set<UUID> manageableDeptIds, Bill.BillStatus status) {
        Specification<Bill> spec = Specification.where(hasStudentDeptIn(manageableDeptIds))
            .and(hasStatus(status));
        return billRepository.count(spec);
    }

    private long countByStatusAndDeadlineBetweenInDeptScope(
        Set<UUID> manageableDeptIds,
        Bill.BillStatus status,
        LocalDateTime from,
        LocalDateTime to
    ) {
        Specification<Bill> spec = Specification.where(hasStudentDeptIn(manageableDeptIds))
            .and(hasStatus(status))
            .and(paymentDeadlineBetweenInclusive(from, to));
        return billRepository.count(spec);
    }

    private long countByStatusAndDeadlineBeforeInDeptScope(
        Set<UUID> manageableDeptIds,
        Bill.BillStatus status,
        LocalDateTime deadline
    ) {
        Specification<Bill> spec = Specification.where(hasStudentDeptIn(manageableDeptIds))
            .and(hasStatus(status))
            .and(paymentDeadlineBefore(deadline));
        return billRepository.count(spec);
    }

    private Specification<Bill> hasStudentDeptIn(Set<UUID> manageableDeptIds) {
        return (root, query, cb) -> root.join("student").get("deptId").in(manageableDeptIds);
    }

    private Specification<Bill> hasStatus(Bill.BillStatus status) {
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    private Specification<Bill> paymentDeadlineBetweenInclusive(LocalDateTime from, LocalDateTime to) {
        return (root, query, cb) -> cb.between(root.get("paymentDeadline"), from, to);
    }

    private Specification<Bill> paymentDeadlineBefore(LocalDateTime deadline) {
        return (root, query, cb) -> cb.lessThan(root.get("paymentDeadline"), deadline);
    }

    private Specification<Bill> buildExpirationSpec(Boolean isExpired, Boolean isExpiredSoon) {
        boolean includeExpired = Boolean.TRUE.equals(isExpired);
        boolean includeExpiredSoon = Boolean.TRUE.equals(isExpiredSoon);
        if (!includeExpired && !includeExpiredSoon) {
            return (root, query, cb) -> null;
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiredSoonDeadline = now.plusDays(3);

        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (includeExpired) {
                predicates.add(cb.lessThan(root.get("paymentDeadline"), now));
            }
            if (includeExpiredSoon) {
                predicates.add(cb.between(root.get("paymentDeadline"), now, expiredSoonDeadline));
            }

            Predicate deadlinePredicate = predicates.size() == 1
                ? predicates.get(0)
                : cb.or(predicates.toArray(new Predicate[0]));
            return cb.and(
                cb.equal(root.get("status"), Bill.BillStatus.未繳費),
                deadlinePredicate
            );
        };
    }

    private int snapshotHistory(Bill bill) {
        int nextVersion = resolveNextHistoryVersion(bill.getId());
        UUID snapshotCreatedBy = bill.getUpdatedBy() != null ? bill.getUpdatedBy() : bill.getCreatedBy();
        if (snapshotCreatedBy == null) {
            throw new IllegalStateException("帳單快照失敗：找不到建立者/更新者。billId=" + bill.getId());
        }

        BillHistory history = billMapper.toHistory(bill, nextVersion, LocalDateTime.now(), snapshotCreatedBy);
        List<BillHistoryItem> historyItems = billMapper.toHistoryItems(
            bill.getItems(),
            history.getBillId(),
            history.getVersion()
        );
        history.setItems(historyItems);
        billHistoryRepository.save(history);
        return nextVersion;
    }

    private Bill copyBillSnapshot(Bill source) {
        Bill snapshot = new Bill();
        snapshot.setId(source.getId());
        snapshot.setStatus(source.getStatus());
        snapshot.setStudent(source.getStudent());
        snapshot.setParentNotified(source.getParentNotified());
        snapshot.setItems(copyBillItems(source.getItems()));
        return snapshot;
    }

    private void applyBillStatusUpdate(Bill bill, Bill.BillStatus status) {
        if (status == null) {
            return;
        }

        bill.setStatus(status);
        if (status == Bill.BillStatus.已繳費 && bill.getPaymentTime() == null) {
            bill.setPaymentTime(LocalDateTime.now());
        } else if (status == Bill.BillStatus.未繳費) {
            bill.setPaymentTime(null);
        }
    }

    private List<BillItem> copyBillItems(List<BillItem> items) {
        if (items == null || items.isEmpty()) {
            return List.of();
        }

        List<BillItem> copies = new ArrayList<>(items.size());
        for (BillItem item : items) {
            BillItem copy = new BillItem();
            copy.setId(item.getId());
            copy.setSubject(item.getSubject());
            copy.setTeachingMethod(item.getTeachingMethod());
            copy.setNumbersOfWeek(item.getNumbersOfWeek());
            copy.setTeacherLevel(item.getTeacherLevel());
            copy.setNumberOfClasses(item.getNumberOfClasses());
            copy.setTuitionFee(item.getTuitionFee());
            copy.setSupplementFee(item.getSupplementFee());
            copies.add(copy);
        }
        return copies;
    }

    private int resolveNextHistoryVersion(UUID billId) {
        return billHistoryRepository.findTopByBillIdOrderByVersionDesc(billId)
            .map(BillHistory::getVersion)
            .map(version -> version + 1)
            .orElse(1);
    }

    private BillViewModal toViewModal(Bill bill) {
        Student student = bill.getStudent();
        UUID studentGradeId = bill.getGrade();
        String studentGradeName = studentGradeId == null
            ? null
            : gradeRepository.findById(studentGradeId).map(g -> g.getName()).orElse(null);

        Map<UUID, String> subjectNameMap = loadSubjectNameMap(bill.getItems());
        Map<UUID, String> teachingMethodNameMap = loadTeachingMethodNameMap(bill.getItems());

        return billMapper.toViewModal(
            bill,
            student != null ? student.getName() : null,
            studentGradeId,
            studentGradeName,
            subjectNameMap,
            teachingMethodNameMap
        );
    }

    private ReceiptData buildReceiptData(Bill bill) {
        Student student = bill.getStudent();
        List<BillItem> items = bill.getItems() == null ? List.of() : bill.getItems();
        LocalDate today = LocalDate.now();
        BigDecimal tuitionAmount = items.stream()
            .map(item -> safe(item.getTuitionFee()))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal materialFee = items.stream()
            .map(item -> safe(item.getSupplementFee()))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal otherFee = safe(bill.getProxyPayment());
        BigDecimal discountFee = safe(bill.getAddtionalTakeOff());
        BigDecimal totalAmount = tuitionAmount.add(materialFee).add(otherFee).subtract(discountFee);

        Map<UUID, String> subjectNameMap = loadSubjectNameMap(items);
        List<String> subjects = buildReceiptSubjects(items, subjectNameMap);
        BillItem primaryItem = items.isEmpty() ? null : items.get(0);

        UUID studentGradeId = bill.getGrade();
        String gradeName = studentGradeId == null
            ? ""
            : gradeRepository.findById(studentGradeId).map(g -> g.getName()).orElse("");

        return new ReceiptData(
            bill.getId(),
            today.getYear() + "_",
            student == null ? "" : student.getName(),
            today.format(RECEIPT_DATE_FORMATTER),
            gradeName,
            buildReceiptCourseName(items),
            buildReceiptWeeklyFrequency(items),
            buildCoursePeriodText(primaryItem),
            buildCourseStartDateText(bill, primaryItem, today),
            subjects,
            tuitionAmount,
            materialFee,
            otherFee,
            discountFee,
            totalAmount,
            totalAmount,
            formatTuitionClearDate(today)
        );
    }

    private TuitionFeeData buildTuitionFeeData(Bill bill) {
        Student student = bill.getStudent();
        List<BillItem> items = bill.getItems() == null ? List.of() : bill.getItems();
        BillItem primaryItem = items.isEmpty() ? null : items.get(0);
        LocalDate today = LocalDate.now();

        BigDecimal tuitionAmount = items.stream()
            .map(item -> safe(item.getTuitionFee()))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal materialFee = items.stream()
            .map(item -> safe(item.getSupplementFee()))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal proxyPayment = safe(bill.getProxyPayment());
        BigDecimal notificationTotalFee = tuitionAmount
            .add(materialFee)
            .add(proxyPayment)
            .subtract(safe(bill.getAddtionalTakeOff()));

        Map<UUID, String> subjectNameMap = loadSubjectNameMap(items);
        LocalDate courseStartDate = resolveCourseStartDate(bill, primaryItem, today);
        UUID studentGradeId = bill.getGrade();
        String gradeName = studentGradeId == null
            ? ""
            : gradeRepository.findById(studentGradeId).map(g -> g.getName()).orElse("");

        BigDecimal courseMonths = resolveCourseMonths(primaryItem);
        BigDecimal discountRate = resolveMonthsDiscountRate(courseMonths);
        BigDecimal tuitionUnitAmount = courseMonths.compareTo(BigDecimal.ZERO) <= 0 || discountRate.compareTo(BigDecimal.ZERO) <= 0
            ? tuitionAmount
            : tuitionAmount.divide(courseMonths.multiply(discountRate), 2, RoundingMode.HALF_UP);
        BigDecimal materialMonthCount = materialFee.compareTo(BigDecimal.ZERO) <= 0
            ? BigDecimal.ZERO
            : materialFee.divide(SUPPLEMENT_FEE_PER_MONTH, 2, RoundingMode.HALF_UP);

        return new TuitionFeeData(
            bill.getId(),
            student == null ? "" : student.getName(),
            gradeName,
            resolveRocYearText(courseStartDate),
            courseStartDate,
            buildTuitionWeeklyFrequency(primaryItem),
            courseMonths,
            primaryItem == null || primaryItem.getNumberOfClasses() == null ? BigDecimal.ZERO : BigDecimal.valueOf(primaryItem.getNumberOfClasses()),
            buildCourseName(primaryItem),
            primaryItem == null ? "" : buildTeacherLevelNames(primaryItem),
            primaryItem == null || primaryItem.getSubject() == null
                ? ""
                : subjectNameMap.getOrDefault(primaryItem.getSubject(), ""),
            tuitionUnitAmount,
            courseMonths,
            discountRate,
            tuitionAmount,
            SUPPLEMENT_FEE_PER_MONTH,
            BigDecimal.ONE,
            materialMonthCount,
            materialFee,
            formatAdjustmentLabel(bill.getAddtionalTakeOff(), "折扣"),
            formatAdjustmentLabel(bill.getProxyPayment(), "代繳費"),
            formatTuitionClearDate(today),
            today,
            resolveRemainingLessonCount(bill, primaryItem),
            notificationTotalFee,
            resolvePaymentPlanName(courseMonths),
            primaryItem == null || primaryItem.getNumberOfClasses() == null ? BigDecimal.ZERO : BigDecimal.valueOf(primaryItem.getNumberOfClasses()),
            resolvePaymentPlanDiscountDisplay(discountRate)
        );
    }

    private String formatTuitionClearDate(LocalDate date) {
        if (date == null) {
            return "";
        }
        return date.format(TUITION_CLEAR_DATE_FORMATTER) + " 繳清";
    }

    private String buildCourseName(BillItem item) {
        if (item == null) {
            return "";
        }

        return teachingMethodService.getNameMap(Set.of(item.getTeachingMethod()))
            .getOrDefault(item.getTeachingMethod(), "");
    }

    private String buildReceiptCourseName(List<BillItem> items) {
        if (items == null || items.isEmpty()) {
            return "";
        }

        Set<UUID> teachingMethodIds = items.stream()
            .map(BillItem::getTeachingMethod)
            .filter(id -> id != null)
            .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));
        Map<UUID, String> teachingMethodNameMap = teachingMethodService.getNameMap(teachingMethodIds);
        LinkedHashSet<String> teachingMethodNames = teachingMethodIds.stream()
            .map(id -> teachingMethodNameMap.getOrDefault(id, ""))
            .filter(name -> !name.isBlank())
            .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));

        boolean hasOneToOne = teachingMethodNames.contains("一對一");
        boolean hasOneToTwo = teachingMethodNames.contains("一對二");
        if (hasOneToOne && hasOneToTwo) {
            return "一對一和一對二";
        }

        String teachingMethodName = teachingMethodNames.stream().findFirst().orElse("");
        String teacherLevelName = buildReceiptTeacherLevelName(items);
        if (teachingMethodName.isBlank()) {
            return teacherLevelName;
        }
        return teacherLevelName.isBlank() ? teachingMethodName : teachingMethodName + "/" + teacherLevelName;
    }

    private String buildReceiptTeacherLevelName(List<BillItem> items) {
        Set<UUID> teacherLevelIds = items.stream()
            .filter(item -> item.getTeacherLevel() != null)
            .flatMap(item -> item.getTeacherLevel().keySet().stream())
            .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));
        if (teacherLevelIds.isEmpty()) {
            return "";
        }

        Set<String> teacherLevelNames = teacherLevelRepository.findAllById(teacherLevelIds).stream()
            .map(TeacherLevelItem::getName)
            .filter(name -> name != null && !name.isBlank())
            .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));

        boolean hasIndividual = teacherLevelNames.contains("個別指導");
        boolean hasProfessional = teacherLevelNames.contains("專業指導");
        if (hasIndividual && hasProfessional) {
            return "個專混合";
        }
        return teacherLevelNames.stream().findFirst().orElse("");
    }

    private List<String> buildReceiptSubjects(List<BillItem> items, Map<UUID, String> subjectNameMap) {
        List<String> subjects = new ArrayList<>();
        for (BillItem item : items) {
            if (subjects.size() >= 5) {
                break;
            }
            subjects.add(subjectNameMap.getOrDefault(item.getSubject(), ""));
        }
        while (subjects.size() < 5) {
            subjects.add("");
        }
        return subjects;
    }

    private String buildTeacherLevelNames(BillItem item) {
        if (item == null || item.getTeacherLevel() == null || item.getTeacherLevel().isEmpty()) {
            return "";
        }

        Map<UUID, TeacherLevelItem> teacherLevelMap = teacherLevelRepository.findAllById(item.getTeacherLevel().keySet()).stream()
            .collect(java.util.stream.Collectors.toMap(TeacherLevelItem::getId, teacherLevel -> teacherLevel));

        return item.getTeacherLevel().entrySet().stream()
            .sorted(Map.Entry.comparingByKey())
            .map(entry -> {
                TeacherLevelItem teacherLevel = teacherLevelMap.get(entry.getKey());
                String name = teacherLevel == null ? entry.getKey().toString() : teacherLevel.getName();
                Integer count = entry.getValue();
                return count == null || count <= 1 ? name : name + "x" + count;
            })
            .collect(java.util.stream.Collectors.joining("+"));
    }

    private String buildWeeklyFrequency(BillItem item) {
        if (item == null || item.getNumbersOfWeek() == null) {
            return "";
        }
        return numbersOfWeekRepository.findById(item.getNumbersOfWeek())
            .map(numbersOfWeek -> {
                String value = numbersOfWeek.getValue();
                return value == null || value.isBlank() ? numbersOfWeek.getName() : "每週" + value + "回";
            })
            .orElse("");
    }

    private String buildReceiptWeeklyFrequency(List<BillItem> items) {
        if (items == null || items.isEmpty()) {
            return "";
        }

        int total = items.stream()
            .mapToInt(this::resolveNumberOfWeeks)
            .sum();
        return total <= 0 ? "" : "每週" + total + "回";
    }

    private String buildTuitionWeeklyFrequency(BillItem item) {
        if (item == null || item.getNumbersOfWeek() == null) {
            return "";
        }
        return numbersOfWeekRepository.findById(item.getNumbersOfWeek())
            .map(numbersOfWeek -> {
                String name = numbersOfWeek.getName();
                if (name != null && !name.isBlank()) {
                    return name;
                }
                String value = numbersOfWeek.getValue();
                return value == null || value.isBlank() ? "" : "週" + value + "回";
            })
            .orElse("");
    }

    private String buildCoursePeriodText(BillItem item) {
        if (item == null || item.getNumberOfClasses() == null) {
            return "";
        }

        int numberOfWeeks = resolveNumberOfWeeks(item);
        BigDecimal months = numberOfWeeks <= 0
            ? BigDecimal.ZERO
            : BigDecimal.valueOf(item.getNumberOfClasses())
                .divide(BigDecimal.valueOf(numberOfWeeks), 2, RoundingMode.HALF_UP)
                .divide(BigDecimal.valueOf(4), 2, RoundingMode.HALF_UP)
                .stripTrailingZeros();
        return "期間：" + months.toPlainString() + "個月(共" + item.getNumberOfClasses() + "堂)";
    }

    private String buildCourseStartDateText(Bill bill, BillItem item, LocalDate today) {
        LocalDate startDate = resolveCourseStartDate(bill, item, today);
        return startDate == null ? "" : "(自" + toRocDate(startDate) + "起)";
    }

    private BigDecimal resolveCourseMonths(BillItem item) {
        if (item == null || item.getNumberOfClasses() == null) {
            return BigDecimal.ZERO;
        }

        int numberOfWeeks = resolveNumberOfWeeks(item);
        if (numberOfWeeks <= 0) {
            return BigDecimal.ZERO;
        }

        return BigDecimal.valueOf(item.getNumberOfClasses())
            .divide(BigDecimal.valueOf(numberOfWeeks), 2, RoundingMode.HALF_UP)
            .divide(BigDecimal.valueOf(4), 2, RoundingMode.HALF_UP)
            .stripTrailingZeros();
    }

    private String resolveRocYearText(LocalDate date) {
        if (date == null) {
            return "";
        }
        return (date.getYear() - 1911) + "年";
    }

    private String resolvePaymentPlanName(BigDecimal months) {
        if (months == null || months.compareTo(BigDecimal.ZERO) <= 0) {
            return "";
        }
        if (months.compareTo(BigDecimal.valueOf(6)) >= 0) {
            return "半年繳";
        }
        if (months.compareTo(BigDecimal.valueOf(3)) >= 0) {
            return "季繳";
        }
        return months.stripTrailingZeros().toPlainString() + "個月繳";
    }

    private BigDecimal resolvePaymentPlanDiscountDisplay(BigDecimal discountRate) {
        if (discountRate == null || discountRate.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }

        BigDecimal normalized = discountRate.stripTrailingZeros();
        int scale = Math.max(normalized.scale(), 0);
        return normalized.movePointRight(scale);
    }

    private BigDecimal resolveRemainingLessonCount(Bill bill, BillItem primaryItem) {
        if (bill.getStudent() == null || primaryItem == null || primaryItem.getSubject() == null || primaryItem.getTeachingMethod() == null) {
            return BigDecimal.ZERO;
        }

        BigDecimal classHours = resolveClassHours();
        if (classHours.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }

        return studentCourseBalanceRepository.findByStudentIdAndSubjectIdAndTeachingMethodId(
                bill.getStudent().getId(),
                primaryItem.getSubject(),
                primaryItem.getTeachingMethod()
            )
            .map(StudentCourseBalance::getRemainingHours)
            .map(this::normalizeHours)
            .map(remainingHours -> remainingHours.divide(classHours, 0, RoundingMode.CEILING))
            .orElse(BigDecimal.ZERO);
    }

    private String formatAdjustmentLabel(BigDecimal amount, String label) {
        String value = safe(amount).stripTrailingZeros().toPlainString();
        return value + "（" + label + "）";
    }

    private LocalDate resolveCourseStartDate(Bill bill, BillItem item, LocalDate today) {
        if (bill.getStudent() == null || item == null || item.getSubject() == null || item.getTeachingMethod() == null) {
            return null;
        }

        List<Curriculum> curriculums = curriculumMemberRepository.findStudentCurriculumsByCourseType(
            bill.getStudent().getId(),
            item.getSubject(),
            item.getTeachingMethod()
        );
        if (curriculums.isEmpty()) {
            return today;
        }

        BigDecimal oldRemainingHours = studentCourseBalanceRepository.findByStudentIdAndSubjectIdAndTeachingMethodId(
                bill.getStudent().getId(),
                item.getSubject(),
                item.getTeachingMethod()
            )
            .map(StudentCourseBalance::getRemainingHours)
            .orElse(BigDecimal.ZERO);

        if (bill.getStatus() == Bill.BillStatus.已繳費 && item.getNumberOfClasses() != null) {
            oldRemainingHours = oldRemainingHours.subtract(
                resolveClassHours().multiply(BigDecimal.valueOf(item.getNumberOfClasses()))
            );
        }
        if (oldRemainingHours.compareTo(BigDecimal.ZERO) < 0) {
            oldRemainingHours = BigDecimal.ZERO;
        }

        int oldRemainingClasses = oldRemainingHours
            .divide(resolveClassHours(), 0, RoundingMode.CEILING)
            .intValue();

        LocalDate cursor = today;
        int matchedClasses = 0;
        int guardDays = 366 * 2;
        for (int i = 0; i < guardDays; i++) {
            LocalDate candidate = cursor.plusDays(i);
            if (!hasCurriculumOnDate(curriculums, candidate)) {
                continue;
            }
            if (matchedClasses >= oldRemainingClasses) {
                return candidate;
            }
            matchedClasses++;
        }
        return today;
    }

    private boolean hasCurriculumOnDate(List<Curriculum> curriculums, LocalDate date) {
        int week = date.getDayOfWeek().getValue();
        return curriculums.stream().anyMatch(curriculum -> week == curriculum.getWeek());
    }

    private int resolveNumberOfWeeks(BillItem item) {
        if (item == null || item.getNumbersOfWeek() == null) {
            return 0;
        }
        return numbersOfWeekRepository.findById(item.getNumbersOfWeek())
            .map(NumbersOfWeek::getValue)
            .map(value -> {
                try {
                    return Integer.parseInt(value);
                } catch (NumberFormatException ex) {
                    return 0;
                }
            })
            .orElse(0);
    }

    private String toRocDate(LocalDate date) {
        return (date.getYear() - 1911) + "/" + date.format(RECEIPT_ROC_DATE_FORMATTER);
    }

    private void fillReceiptSheet(Sheet sheet, ReceiptData data) {
        setReceiptText(sheet, "A2", receiptTitle(data.receiptNo()));
        setReceiptText(sheet, "A21", receiptTitle(data.receiptNo()));
        setReceiptText(sheet, "A4", "");
        setReceiptText(sheet, "A23", "");
        setReceiptText(sheet, "D4", buildReceiptLabel("學生姓名", data.studentName()));
        setReceiptText(sheet, "D23", buildReceiptLabel("學生姓名", data.studentName()));
        setReceiptText(sheet, "E4", buildReceiptLabel("日期", data.receiptDate()));
        setReceiptText(sheet, "E23", buildReceiptLabel("日期", data.receiptDate()));
        setReceiptText(sheet, "A6", "年級：" + data.gradeName());
        setReceiptText(sheet, "A25", "年級：" + data.gradeName());
        setReceiptText(sheet, "A7", data.courseName());
        setReceiptText(sheet, "A26", data.courseName());
        setReceiptText(sheet, "A8", data.weeklyFrequency());
        setReceiptText(sheet, "A27", data.weeklyFrequency());
        setReceiptText(sheet, "A9", data.coursePeriodText());
        setReceiptText(sheet, "A28", data.coursePeriodText());
        setReceiptText(sheet, "A10", data.courseStartDateText());
        setReceiptText(sheet, "A29", data.courseStartDateText());
        fillReceiptSubjects(sheet, data.subjects());
        setReceiptNumber(sheet, "D6", data.tuitionAmount());
        setReceiptNumber(sheet, "D25", data.tuitionAmount());
        setReceiptNumber(sheet, "D7", data.materialFee());
        setReceiptNumber(sheet, "D26", data.materialFee());
        setReceiptNumber(sheet, "D8", data.otherFee());
        setReceiptNumber(sheet, "D27", data.otherFee());
        setReceiptText(sheet, "C9", "折扣");
        setReceiptText(sheet, "C28", "折扣");
        setReceiptNumber(sheet, "D9", data.discountFee().negate());
        setReceiptNumber(sheet, "D28", data.discountFee().negate());
        setReceiptNumber(sheet, "C16", data.totalAmount());
        setReceiptNumber(sheet, "C35", data.totalAmount());
        setReceiptNumber(sheet, "C17", data.paidAmount());
        setReceiptNumber(sheet, "C36", data.paidAmount());
        setReceiptText(sheet, "B18", "學費餘款：" + data.balanceDate());
        setReceiptText(sheet, "B37", "學費餘款：" + data.balanceDate());
        setReceiptText(sheet, "E18", "經手人：");
        setReceiptText(sheet, "E37", "經手人：");
    }

    private void fillReceiptSubjects(Sheet sheet, List<String> subjects) {
        for (int i = 0; i < 5; i++) {
            String subject = subjects.size() > i ? subjects.get(i) : "";
            String value = "科目" + (i + 1) + "：" + (subject == null ? "" : subject);
            setReceiptText(sheet, "A" + (11 + i), value);
            setReceiptText(sheet, "A" + (30 + i), value);
        }
    }

    private void fillTuitionFeeBlock(Sheet sheet, TuitionFeeData data, int rowOffset) {
        if (data == null) {
            clearTuitionFeeBlock(sheet, rowOffset);
            return;
        }

        setTuitionText(sheet, "B5", rowOffset, data.studentName());
        setTuitionText(sheet, "B7", rowOffset, data.gradeName());
        setTuitionText(sheet, "J5", rowOffset, data.startYearText());
        setTuitionDate(sheet, "K5", rowOffset, data.startDate());
        setTuitionText(sheet, "M5", rowOffset, data.weeklyFrequency());
        setTuitionNumber(sheet, "N5", rowOffset, data.monthCount());
        setTuitionNumber(sheet, "N6", rowOffset, data.totalLessonCount());
        setTuitionText(sheet, "J8", rowOffset, data.className());
        setTuitionText(sheet, "K8", rowOffset, data.teacherName());
        setTuitionText(sheet, "L8", rowOffset, data.subjectName());
        setTuitionNumber(sheet, "B10", rowOffset, data.tuitionUnitAmount());
        setTuitionNumber(sheet, "D10", rowOffset, data.tuitionMonthCount());
        setTuitionNumber(sheet, "F10", rowOffset, data.tuitionDiscountRate());
        setTuitionNumber(sheet, "H10", rowOffset, data.tuitionAmount());
        setTuitionNumber(sheet, "B11", rowOffset, data.materialUnitAmount());
        setTuitionNumber(sheet, "D11", rowOffset, data.materialMultiplier());
        setTuitionNumber(sheet, "F11", rowOffset, data.materialMonthCount());
        setTuitionNumber(sheet, "H11", rowOffset, data.materialAmount());
        setTuitionText(sheet, "B12", rowOffset, data.addtionalTakeOffLabel());
        setTuitionText(sheet, "D12", rowOffset, data.proxyPaymentLabel());
        setTuitionText(sheet, "K12", rowOffset, data.balanceDate());
        setTuitionNumber(sheet, "N12", rowOffset, data.remainingLessonCount());
        setTuitionNumber(sheet, "H13", rowOffset, data.notificationTotalFee());
        setTuitionText(sheet, "J13", rowOffset, data.paymentPlanName());
        setTuitionNumber(sheet, "K13", rowOffset, data.paymentPlanLessonCount());
        setTuitionNumber(sheet, "M13", rowOffset, data.paymentPlanDiscount());
        setTuitionDate(sheet, "C14", rowOffset, data.formDate());
    }

    private void clearTuitionFeeBlock(Sheet sheet, int rowOffset) {
        for (int rowIndex = rowOffset; rowIndex < rowOffset + TUITION_FEE_BLOCK_ROW_OFFSET; rowIndex++) {
            Row row = sheet.getRow(rowIndex);
            if (row == null) {
                continue;
            }

            for (int columnIndex = 0; columnIndex <= 15; columnIndex++) {
                Cell cell = row.getCell(columnIndex);
                if (cell != null) {
                    clearCell(cell);
                }
            }
        }
    }

    private void setTuitionText(Sheet sheet, String cellAddress, int rowOffset, String value) {
        setText(sheet, shiftCellAddress(cellAddress, rowOffset), value);
    }

    private void setTuitionNumber(Sheet sheet, String cellAddress, int rowOffset, BigDecimal value) {
        setNumber(sheet, shiftCellAddress(cellAddress, rowOffset), value);
    }

    private void setTuitionDate(Sheet sheet, String cellAddress, int rowOffset, LocalDate value) {
        setDate(sheet, shiftCellAddress(cellAddress, rowOffset), value);
    }

    private String buildTuitionFeeSheetName(int index, List<Bill> billsOnSheet) {
        String studentName = billsOnSheet.isEmpty() || billsOnSheet.get(0).getStudent() == null
            ? ""
            : billsOnSheet.get(0).getStudent().getName();
        String baseName = ("學費單-" + index + "-" + studentName).replaceAll("[\\\\/?*\\[\\]:]", "");
        return baseName.length() > 31 ? baseName.substring(0, 31) : baseName;
    }

    private String shiftCellAddress(String cellAddress, int rowOffset) {
        CellReference reference = new CellReference(cellAddress);
        return new CellReference(reference.getRow() + rowOffset, reference.getCol()).formatAsString();
    }

    private String buildReceiptLabel(String label, String value) {
        return label + "：" + (value == null ? "" : value);
    }

    private String receiptTitle(String receiptNo) {
        return "        向品語文文理短期補習班繳費收據   編號：" + receiptNo;
    }

    private void removeNonReceiptSheets(XSSFWorkbook workbook) {
        for (int i = workbook.getNumberOfSheets() - 1; i >= 0; i--) {
            if (!"收據".equals(workbook.getSheetName(i))) {
                workbook.removeSheetAt(i);
            }
        }
    }

    private String buildReceiptSheetName(int index, Bill bill) {
        String studentName = bill.getStudent() == null ? "" : bill.getStudent().getName();
        String baseName = ("收據-" + index + "-" + studentName).replaceAll("[\\\\/?*\\[\\]:]", "");
        return baseName.length() > 31 ? baseName.substring(0, 31) : baseName;
    }

    private void setReceiptText(Sheet sheet, String cellAddress, String value) {
        setText(sheet, cellAddress, value);
    }

    private void setReceiptNumber(Sheet sheet, String cellAddress, BigDecimal value) {
        setNumber(sheet, cellAddress, value);
    }

    private void setText(Sheet sheet, String cellAddress, String value) {
        Cell cell = getOrCreateCell(sheet, cellAddress);
        clearFormulaIfPresent(cell);
        cell.setCellValue(value == null ? "" : value);
    }

    private void setNumber(Sheet sheet, String cellAddress, BigDecimal value) {
        Cell cell = getOrCreateCell(sheet, cellAddress);
        clearFormulaIfPresent(cell);
        cell.setCellValue(safe(value).doubleValue());
    }

    private void setDate(Sheet sheet, String cellAddress, LocalDate value) {
        Cell cell = getOrCreateCell(sheet, cellAddress);
        clearFormulaIfPresent(cell);
        if (value == null) {
            cell.setBlank();
            return;
        }

        cell.setCellValue(java.sql.Date.valueOf(value));
    }

    private void clearFormulaIfPresent(Cell cell) {
        if (cell.getCellType() == CellType.FORMULA) {
            cell.removeFormula();
        }
    }

    private void clearCell(Cell cell) {
        clearFormulaIfPresent(cell);
        cell.setBlank();
    }

    private Cell getOrCreateCell(Sheet sheet, String cellAddress) {
        CellReference reference = new CellReference(cellAddress);
        Row row = sheet.getRow(reference.getRow());
        if (row == null) {
            row = sheet.createRow(reference.getRow());
        }

        Cell cell = row.getCell(reference.getCol());
        if (cell == null) {
            cell = row.createCell(reference.getCol());
        }
        return cell;
    }

    private BillListViewModal toListViewModal(Bill bill) {
        Student student = bill.getStudent();
        String studentGradeName = null;

        if (bill.getGrade() != null) {
            studentGradeName = gradeRepository.findById(bill.getGrade()).map(g -> g.getName()).orElse(null);
        }

        Map<UUID, String> subjectNameMap = loadSubjectNameMap(bill.getItems());
        Map<UUID, String> teachingMethodNameMap = loadTeachingMethodNameMap(bill.getItems());

        return billMapper.toListViewModal(
            bill,
            student != null ? student.getName() : null,
            studentGradeName,
            subjectNameMap,
            teachingMethodNameMap
        );
    }

    private Map<UUID, String> loadSubjectNameMap(List<BillItem> billItems) {
        Set<UUID> subjectIds = extractSubjectIds(billItems);
        return subjectService.getNameMap(subjectIds);
    }

    private Map<UUID, String> loadHistorySubjectNameMap(List<BillHistoryItem> billHistoryItems) {
        Set<UUID> subjectIds = extractHistorySubjectIds(billHistoryItems);
        return subjectService.getNameMap(subjectIds);
    }

    private Map<UUID, String> loadTeachingMethodNameMap(List<BillItem> billItems) {
        Set<UUID> teachingMethodIds = extractTeachingMethodIds(billItems);
        return teachingMethodService.getNameMap(teachingMethodIds);
    }

    private Map<UUID, String> loadHistoryTeachingMethodNameMap(List<BillHistoryItem> billHistoryItems) {
        Set<UUID> teachingMethodIds = extractHistoryTeachingMethodIds(billHistoryItems);
        return teachingMethodService.getNameMap(teachingMethodIds);
    }

    private Set<UUID> extractSubjectIds(List<BillItem> billItems) {
        Set<UUID> ids = new LinkedHashSet<>();
        if (billItems == null) {
            return ids;
        }
        for (BillItem billItem : billItems) {
            if (billItem.getSubject() != null) {
                ids.add(billItem.getSubject());
            }
        }
        return ids;
    }

    private Set<UUID> extractTeachingMethodIds(List<BillItem> billItems) {
        Set<UUID> ids = new LinkedHashSet<>();
        if (billItems == null) {
            return ids;
        }
        for (BillItem billItem : billItems) {
            if (billItem.getTeachingMethod() != null) {
                ids.add(billItem.getTeachingMethod());
            }
        }
        return ids;
    }

    private Set<UUID> extractHistorySubjectIds(List<BillHistoryItem> billHistoryItems) {
        Set<UUID> ids = new LinkedHashSet<>();
        if (billHistoryItems == null) {
            return ids;
        }
        for (BillHistoryItem billHistoryItem : billHistoryItems) {
            if (billHistoryItem.getSubject() != null) {
                ids.add(billHistoryItem.getSubject());
            }
        }
        return ids;
    }

    private Set<UUID> extractHistoryTeachingMethodIds(List<BillHistoryItem> billHistoryItems) {
        Set<UUID> ids = new LinkedHashSet<>();
        if (billHistoryItems == null) {
            return ids;
        }
        for (BillHistoryItem billHistoryItem : billHistoryItems) {
            if (billHistoryItem.getTeachingMethod() != null) {
                ids.add(billHistoryItem.getTeachingMethod());
            }
        }
        return ids;
    }

    private BigDecimal calculateTotalFee(Bill bill) {
        BigDecimal billItemsFee = bill.getItems().stream()
            .map(item -> safe(item.getTuitionFee()).add(safe(item.getSupplementFee())))
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        return billItemsFee
            .add(safe(bill.getProxyPayment()))
            .subtract(safe(bill.getDepositPaid()))
            .subtract(safe(bill.getAddtionalTakeOff()));
    }

    private BigDecimal safe(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private BigDecimal resolveMonthsDiscountRate(BigDecimal months) {
        Map.Entry<Integer, BigDecimal> entry = MONTH_DISCOUNT_RATES.floorEntry(months.intValue());
        return entry == null ? BigDecimal.ONE : entry.getValue();
    }

    private int sumNumberOfClasses(Bill bill) {
        if (bill.getItems() == null) {
            return 0;
        }
        return bill.getItems().stream()
            .map(BillItem::getNumberOfClasses)
            .filter(v -> v != null)
            .mapToInt(Integer::intValue)
            .sum();
    }

    private record CourseBalanceKey(
        UUID subjectId,
        UUID teachingMethodId
    ) {}

    private record BillItemLot(
        UUID billItemId,
        UUID billId,
        LocalDateTime createdAt,
        BigDecimal purchasedHours
    ) {}

    private record BillItemBalance(
        BigDecimal purchasedHours,
        BigDecimal consumedHours,
        BigDecimal remainingHours
    ) {}

    private record TuitionFeeCalculation(
        BigDecimal tuitionFee,
        BigDecimal supplementFee
    ) {}

    public record AutoBillRunResult(
        boolean enabled,
        int createdCount,
        int skippedCount,
        List<String> messages
    ) {}

    private record ReceiptData(
        UUID billId,
        String receiptNo,
        String studentName,
        String receiptDate,
        String gradeName,
        String courseName,
        String weeklyFrequency,
        String coursePeriodText,
        String courseStartDateText,
        List<String> subjects,
        BigDecimal tuitionAmount,
        BigDecimal materialFee,
        BigDecimal otherFee,
        BigDecimal discountFee,
        BigDecimal totalAmount,
        BigDecimal paidAmount,
        String balanceDate
    ) {}

    private record TuitionFeeData(
        UUID billId,
        String studentName,
        String gradeName,
        String startYearText,
        LocalDate startDate,
        String weeklyFrequency,
        BigDecimal monthCount,
        BigDecimal totalLessonCount,
        String className,
        String teacherName,
        String subjectName,
        BigDecimal tuitionUnitAmount,
        BigDecimal tuitionMonthCount,
        BigDecimal tuitionDiscountRate,
        BigDecimal tuitionAmount,
        BigDecimal materialUnitAmount,
        BigDecimal materialMultiplier,
        BigDecimal materialMonthCount,
        BigDecimal materialAmount,
        String addtionalTakeOffLabel,
        String proxyPaymentLabel,
        String balanceDate,
        LocalDate formDate,
        BigDecimal remainingLessonCount,
        BigDecimal notificationTotalFee,
        String paymentPlanName,
        BigDecimal paymentPlanLessonCount,
        BigDecimal paymentPlanDiscount
    ) {}

    private record RefundedBillItemTotal(
        Integer refundClasses,
        BigDecimal refundHours
    ) {
        private static final RefundedBillItemTotal ZERO = new RefundedBillItemTotal(
            0,
            BigDecimal.ZERO.setScale(HOURS_SCALE, RoundingMode.HALF_UP)
        );

        private RefundedBillItemTotal add(RefundedBillItemTotal other) {
            return new RefundedBillItemTotal(
                safeInt(refundClasses) + safeInt(other.refundClasses()),
                refundHours.add(other.refundHours()).setScale(HOURS_SCALE, RoundingMode.HALF_UP)
            );
        }

        private static int safeInt(Integer value) {
            return value == null ? 0 : value;
        }
    }
}
