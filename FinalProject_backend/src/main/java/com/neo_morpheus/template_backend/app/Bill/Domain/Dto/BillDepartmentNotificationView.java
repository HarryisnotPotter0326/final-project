package com.neo_morpheus.template_backend.app.Bill.Domain.Dto;

import com.neo_morpheus.template_backend.app.Bill.Domain.BillDepartmentNotification;
import java.time.LocalDateTime;
import java.util.UUID;

public record BillDepartmentNotificationView(
    UUID id, UUID billId, UUID studentId, UUID deptId, LocalDateTime sentAt,
    UUID sentBy, String sentByName, String status, String content
) {
    public static BillDepartmentNotificationView from(BillDepartmentNotification entry, String senderName) {
        String legacyPrefix = "繳費單 " + entry.getBillId();
        String readableContent = entry.getContent().startsWith(legacyPrefix)
            ? "繳費單" + entry.getContent().substring(legacyPrefix.length())
            : entry.getContent();
        return new BillDepartmentNotificationView(entry.getId(), entry.getBillId(), entry.getStudentId(),
            entry.getDeptId(), entry.getSentAt(), entry.getSentBy(), senderName,
            entry.getStatus(), readableContent);
    }
}
