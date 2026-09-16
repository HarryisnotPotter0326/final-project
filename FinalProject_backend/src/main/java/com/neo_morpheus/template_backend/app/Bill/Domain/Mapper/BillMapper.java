package com.neo_morpheus.template_backend.app.Bill.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillHistory;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillHistoryItem;
import com.neo_morpheus.template_backend.app.Bill.Domain.BillItem;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillCreateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillItemModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillListViewModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillUpdateModal;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillViewModal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE,
    unmappedTargetPolicy = ReportingPolicy.IGNORE
)
public interface BillMapper {

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "student", ignore = true)
    @Mapping(target = "grade", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "branchNotified", ignore = true)
    @Mapping(target = "parentNotified", ignore = true)
    @Mapping(target = "paymentDeadline", ignore = true)
    @Mapping(target = "paymentTime", ignore = true)
    @Mapping(target = "totalFee", ignore = true)
    Bill toEntity(BillCreateModal request);

    @Mapping(target = "student.id", source = "studentId")
    @Mapping(target = "grade", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "branchNotified", ignore = true)
    @Mapping(target = "parentNotified", ignore = true)
    @Mapping(target = "paymentDeadline", ignore = true)
    @Mapping(target = "paymentTime", ignore = true)
    @Mapping(target = "totalFee", ignore = true)
    void updateEntity(BillUpdateModal request, @MappingTarget Bill bill);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "bill", ignore = true)
    @Mapping(target = "subject", source = "subjectId")
    @Mapping(target = "teachingMethod", source = "teachingMethodId")
    @Mapping(target = "numbersOfWeek", source = "numbersOfWeekId")
    @Mapping(target = "numberOfClasses", source = "numberOfClassesId")
    BillItem toBillItem(BillItemModal request);

    default List<BillItem> toBillItems(List<BillItemModal> requests) {
        if (requests == null || requests.isEmpty()) {
            return List.of();
        }

        return requests.stream()
            .map(this::toBillItem)
            .peek(item -> item.setId(UUID.randomUUID()))
            .collect(Collectors.toList());
    }

    default List<BillItem> toBillItemsForCreate(List<BillItemModal> requests) {
        if (requests == null || requests.isEmpty()) {
            return List.of();
        }

        return requests.stream()
            .map(this::toBillItem)
            .peek(item -> item.setId(UUID.randomUUID()))
            .collect(Collectors.toList());
    }

    @Mapping(target = "studentId", source = "bill.student.id")
    @Mapping(target = "studentGradeId", source = "bill.grade")
    @Mapping(target = "tuitionFeeVersionId", source = "bill.tuitionFeeVersionId")
    BillViewModal toViewModalRaw(
        Bill bill,
        String studentName,
        UUID studentGradeId,
        String studentGradeName,
        Integer totalNumberOfClasses,
        List<BillViewModal.BillItemViewModal> billItems
    );

    @Mapping(target = "studentId", source = "bill.student.id")
    @Mapping(target = "tuitionFeeVersionId", source = "bill.tuitionFeeVersionId")
    BillListViewModal toListViewModalRaw(
        Bill bill,
        String studentName,
        String studentGradeName,
        Integer subjectCount,
        List<BillListViewModal.BillListItemViewModal> billItems,
        Integer totalNumberOfClasses
    );

    default BillViewModal toViewModal(
        Bill bill,
        String studentName,
        UUID studentGradeId,
        String studentGradeName,
        Map<UUID, String> subjectNameMap,
        Map<UUID, String> teachingMethodNameMap
    ) {
        List<BillItem> billItems = bill.getItems() == null ? List.of() : bill.getItems();

        List<BillViewModal.BillItemViewModal> itemViewModals = billItems.stream()
            .map(item -> toItemViewModal(
                item,
                subjectNameMap.get(item.getSubject()),
                teachingMethodNameMap.get(item.getTeachingMethod())
            ))
            .toList();

        int totalNumberOfClasses = billItems.stream()
            .map(BillItem::getNumberOfClasses)
            .filter(v -> v != null)
            .mapToInt(Integer::intValue)
            .sum();

        return toViewModalRaw(
            bill,
            studentName,
            studentGradeId,
            studentGradeName,
            totalNumberOfClasses,
            itemViewModals
        );
    }

    default BillListViewModal toListViewModal(
        Bill bill,
        String studentName,
        String studentGradeName,
        Map<UUID, String> subjectNameMap,
        Map<UUID, String> teachingMethodNameMap
    ) {
        List<BillItem> billItems = bill.getItems() == null ? List.of() : bill.getItems();

        List<BillListViewModal.BillListItemViewModal> itemViewModals = billItems.stream()
            .map(item -> toListItemViewModal(
                subjectNameMap.get(item.getSubject()),
                teachingMethodNameMap.get(item.getTeachingMethod()),
                item.getNumberOfClasses()
            ))
            .toList();

        int totalNumberOfClasses = billItems.stream()
            .map(BillItem::getNumberOfClasses)
            .filter(v -> v != null)
            .mapToInt(Integer::intValue)
            .sum();

        return toListViewModalRaw(
            bill,
            studentName,
            studentGradeName,
            billItems.size(),
            itemViewModals,
            totalNumberOfClasses
        );
    }

    @Mapping(target = "subjectId", source = "billItem.subject")
    @Mapping(target = "teachingMethodId", source = "billItem.teachingMethod")
    @Mapping(target = "numbersOfWeekId", source = "billItem.numbersOfWeek")
    BillViewModal.BillItemViewModal toItemViewModal(
        BillItem billItem,
        String subjectName,
        String teachingMethodName
    );

    BillListViewModal.BillListItemViewModal toListItemViewModal(
        String subjectName,
        String teachingMethodName,
        Integer numberOfClasses
    );

    @Mapping(target = "billId", source = "bill.id")
    @Mapping(target = "version", source = "version")
    @Mapping(target = "student", source = "bill.student.id")
    @Mapping(target = "grade", source = "bill.grade")
    @Mapping(target = "tuitionFeeVersionId", source = "bill.tuitionFeeVersionId")
    @Mapping(target = "proxyPayment", source = "bill.proxyPayment")
    @Mapping(target = "depositPaid", source = "bill.depositPaid")
    @Mapping(target = "addtionalTakeOff", source = "bill.addtionalTakeOff")
    @Mapping(target = "totalFee", source = "bill.totalFee")
    @Mapping(target = "comment", source = "bill.comment")
    @Mapping(target = "createdAt", source = "snapshotCreatedAt")
    @Mapping(target = "createdBy", source = "snapshotCreatedBy")
    BillHistory toHistory(Bill bill, Integer version, LocalDateTime snapshotCreatedAt, UUID snapshotCreatedBy);

    @Mapping(target = "id", source = "historyItemId")
    @Mapping(target = "billHistoryId", source = "billHistoryId")
    @Mapping(target = "version", source = "version")
    @Mapping(target = "subject", source = "billItem.subject")
    @Mapping(target = "teachingMethod", source = "billItem.teachingMethod")
    @Mapping(target = "numbersOfWeek", source = "billItem.numbersOfWeek")
    @Mapping(target = "teacherLevel", source = "billItem.teacherLevel")
    @Mapping(target = "numberOfClasses", source = "billItem.numberOfClasses")
    @Mapping(target = "tuitionFee", source = "billItem.tuitionFee")
    @Mapping(target = "supplementFee", source = "billItem.supplementFee")
    BillHistoryItem toHistoryItem(BillItem billItem, UUID historyItemId, UUID billHistoryId, Integer version);

    default List<BillHistoryItem> toHistoryItems(List<BillItem> billItems, UUID billHistoryId, Integer version) {
        if (billItems == null || billItems.isEmpty()) {
            return List.of();
        }

        List<BillHistoryItem> historyItems = new ArrayList<>(billItems.size());
        for (BillItem billItem : billItems) {
            historyItems.add(toHistoryItem(billItem, UUID.randomUUID(), billHistoryId, version));
        }
        return historyItems;
    }
}
