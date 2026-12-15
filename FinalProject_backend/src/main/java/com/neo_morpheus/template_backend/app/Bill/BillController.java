package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillDepartmentNotification;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillHistoryDetailViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillDepartmentNotificationView;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillCreateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillHistoryViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillListViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillMarkDepartmentMessageSentModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillRefundCreateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillRefundOptionsViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillRefundViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillStatViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillTuitionFeeCalculateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillTuitionFeeFileModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillTuitionFeeViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillUpdateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.app.User.UserRepository;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.UUID;
import java.nio.charset.StandardCharsets;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// TODO: 繳費單檔案
// TODO: 收據檔案
// TODO: 退費
@Tag(name = "Bill", description = "Bill CRUD APIs")
@RestController
@DeptRequire
@RequestMapping("/api/bills")
public class BillController {

    private final BillService billService;
    private final BillDepartmentNotificationService departmentNotifications;
    private final UserRepository users;

    String TUITION_FEE_FILE_NAME = "學費單.xlsm";
    String RECEIPTS_FILE_NAME = "收據.xlsx";

    public BillController(BillService billService, BillDepartmentNotificationService departmentNotifications,
                          UserRepository users) {
        this.billService = billService;
        this.departmentNotifications = departmentNotifications;
        this.users = users;
    }

    @RequirePermission("BILL:CREATE")
    @Operation(summary = "Create bill", description = "Create a new bill")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillViewModal>> create(@Valid @RequestBody BillCreateModal request) {
        return ResponseEntity.ok(ApiResponse.success(billService.create(request)));
    }

    @RequirePermission("BILL:CREATE")
    @Operation(summary = "Trigger auto bill creation", description = "Create renewal bills for continuing students whose remaining hours are <= 25%")
    @PostMapping(value = "/auto-add/trigger", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillService.AutoBillRunResult>> triggerAutoAddBills() {
        return ResponseEntity.ok(ApiResponse.success(billService.triggerAutoAddBillsInCurrentDeptScope()));
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "Get bill statistics", description = "Get bill statistics")
    @GetMapping(value = "/stat", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillStatViewModal>> getStat() {
        return ResponseEntity.ok(ApiResponse.success(billService.getStat()));
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "Get parent payment message", description = "Get payment message for parents by bill id")
    @GetMapping(value = "/{id}/message/parents", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<String>> getParentPaymentMessage(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(billService.getParentPaymentMessage(id)));
    }

    @RequirePermission("BILL:UPDATE")
    @Operation(summary = "Batch mark department message sent", description = "Mark department message sent by bill id list")
    @PostMapping(value = "/message/department", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> markDepartmentMessageSent(
        @Valid @RequestBody BillMarkDepartmentMessageSentModal request
    ) {
        departmentNotifications.deliver(request.idList());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @RequirePermission("BILL:READ")
    @GetMapping(value = "/{id}/message/department", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<BillDepartmentNotificationView>>> departmentNotificationHistory(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(notificationViews(departmentNotifications.history(id))));
    }

    @RequirePermission("BILL:READ")
    @GetMapping(value = "/message/department/inbox", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<BillDepartmentNotificationView>>> departmentNotificationInbox() {
        return ResponseEntity.ok(ApiResponse.success(notificationViews(departmentNotifications.inbox())));
    }

    private List<BillDepartmentNotificationView> notificationViews(List<BillDepartmentNotification> entries) {
        Map<UUID, String> names = users.findAllById(entries.stream().map(BillDepartmentNotification::getSentBy)
            .filter(java.util.Objects::nonNull).distinct().toList()).stream()
            .collect(Collectors.toMap(User::getId, User::getName));
        return entries.stream().map(entry -> BillDepartmentNotificationView.from(entry,
            names.getOrDefault(entry.getSentBy(), "未知操作者"))).toList();
    }

    @RequirePermission("BILL:UPDATE")
    @Operation(summary = "Batch mark parent message sent", description = "Mark parent message sent by bill id list")
    @PostMapping(value = "/message/parents", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> markParentMessageSent(
        @Valid @RequestBody BillMarkDepartmentMessageSentModal request
    ) {
        billService.markParentMessageSent(request.idList());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "Get bill", description = "Get bill by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(billService.get(id)));
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "Get bill refund options", description = "Get refundable bill items and inferred remaining classes by bill id")
    @GetMapping(value = "/{id}/refund/options", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillRefundOptionsViewModal>> getRefundOptions(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(billService.getRefundOptions(id)));
    }

    @RequirePermission("BILL:UPDATE")
    @Operation(summary = "Refund bill", description = "Create a refund record for selected bill items")
    @PostMapping(value = "/{id}/refund", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillRefundViewModal>> refund(
        @PathVariable UUID id,
        @Valid @RequestBody BillRefundCreateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(billService.refund(id, request)));
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "List student bill history", description = "List bill history by student id")
    @GetMapping(value = "/students/{studentId}/history", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<BillHistoryViewModal>>> listStudentBillHistory(@PathVariable UUID studentId) {
        return ResponseEntity.ok(ApiResponse.success(billService.listStudentBillHistory(studentId)));
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "Get bill history", description = "Get bill history by bill id and version")
    @GetMapping(value = "/history/{historyId}/{version}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillHistoryDetailViewModal>> getHistory(
        @PathVariable UUID historyId,
        @PathVariable Integer version
    ) {
        return ResponseEntity.ok(ApiResponse.success(billService.getHistory(historyId, version)));
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "Calculate tuition fee", description = "Calculate tuition fee and supplement fee")
    @PostMapping(value = "/fee/tuition", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillTuitionFeeViewModal>> calculateTuitionFee(
        @Valid @RequestBody BillTuitionFeeCalculateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            billService.calculateTuitionFee(request)
        ));
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "Export tuition fee excel", description = "Export tuition fee excel by bill id list")
    @PostMapping(
        value = "/file/tuition-fee",
        consumes = MediaType.APPLICATION_JSON_VALUE,
        produces = "application/vnd.ms-excel.sheet.macroEnabled.12"
    )
    public ResponseEntity<byte[]> exportTuitionFeeFile(
        @Valid @RequestBody BillTuitionFeeFileModal request
    ) {
        byte[] fileBytes = billService.exportTuitionFeeFile(request.idList());
        return ResponseEntity.ok()
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.attachment()
                    .filename(TUITION_FEE_FILE_NAME, StandardCharsets.UTF_8)
                    .build()
                    .toString()
            )
            .contentType(MediaType.parseMediaType("application/vnd.ms-excel.sheet.macroEnabled.12"))
            .body(fileBytes);
    }

    // 列印收據會把未繳費的繳費單改為已繳費，所以需要更新權限
    @RequirePermission("BILL:UPDATE")
    @Operation(
        summary = "Export receipt excel",
        description = "Export receipt excel by bill id list and mark unpaid bills as paid"
    )
    @PostMapping(
        value = "/file/reciepts",
        consumes = MediaType.APPLICATION_JSON_VALUE,
        produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    public ResponseEntity<byte[]> exportReceiptFile(
        @Valid @RequestBody BillTuitionFeeFileModal request
    ) {
        byte[] fileBytes = billService.exportReceiptFile(request.idList());
        return ResponseEntity.ok()
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.attachment()
                    .filename(RECEIPTS_FILE_NAME, StandardCharsets.UTF_8)
                    .build()
                    .toString()
            )
            .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
            .body(fileBytes);
    }

    @RequirePermission("BILL:READ")
    @Operation(summary = "List bills", description = "List bills with filters and pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<BillListViewModal>>> list(
        @RequestParam(required = false) UUID studentId,
        @RequestParam(required = false) UUID gradeId,
        @RequestParam(required = false) UUID subjectId,
        @RequestParam(required = false) Bill.BillStatus status,
        @RequestParam(required = false) Boolean isExpired,
        @RequestParam(required = false) Boolean isExpiredSoon,
        @RequestParam(required = false) LocalDateTime paymentDeadlineFrom,
        @RequestParam(required = false) LocalDateTime paymentDeadlineTo,
        @RequestParam(required = false) String studentName,
        @RequestParam(required = false) Boolean branchNotified,
        @RequestParam(required = false) Boolean parentNotified,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);

        return ResponseEntity.ok(
            ApiResponse.success(
                billService.list(
                    studentId,
                    gradeId,
                    subjectId,
                    status,
                    isExpired,
                    isExpiredSoon,
                    branchNotified,
                    parentNotified,
                    paymentDeadlineFrom,
                    paymentDeadlineTo,
                    studentName,
                    pageable
                )
            )
        );
    }

    @RequirePermission("BILL:UPDATE")
    @Operation(summary = "Update bill", description = "Update bill by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BillViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody BillUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(billService.update(id, request)));
    }

    @RequirePermission("BILL:DELETE")
    @Operation(summary = "Delete bill", description = "Delete bill by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        billService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
