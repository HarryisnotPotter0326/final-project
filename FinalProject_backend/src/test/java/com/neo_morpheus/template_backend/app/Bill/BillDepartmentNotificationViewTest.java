package com.neo_morpheus.template_backend.app.Bill;

import static org.assertj.core.api.Assertions.assertThat;

import com.neo_morpheus.template_backend.app.Bill.Domain.BillDepartmentNotification;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillDepartmentNotificationView;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class BillDepartmentNotificationViewTest {
    @Test
    void oldNotificationUsesReadableBillTextAndSenderName() {
        UUID billId = UUID.randomUUID();
        BillDepartmentNotification entry = new BillDepartmentNotification();
        entry.setBillId(billId);
        entry.setContent("繳費單 " + billId + "：學生 王小明，金額 1000，繳費期限 2026-10-10");

        BillDepartmentNotificationView view = BillDepartmentNotificationView.from(entry, "陳老師");

        assertThat(view.billId()).isEqualTo(billId);
        assertThat(view.content()).isEqualTo("繳費單：學生 王小明，金額 1000，繳費期限 2026-10-10");
        assertThat(view.sentByName()).isEqualTo("陳老師");
    }

    @Test
    void oldFailureNotificationDoesNotShowBillId() {
        UUID billId = UUID.randomUUID();
        BillDepartmentNotification entry = new BillDepartmentNotification();
        entry.setBillId(billId);
        entry.setContent("繳費單 " + billId + " 投遞失敗：服務中斷");

        assertThat(BillDepartmentNotificationView.from(entry, "未知操作者").content())
            .isEqualTo("繳費單 投遞失敗：服務中斷");
    }
}
