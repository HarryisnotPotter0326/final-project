package com.neo_morpheus.template_backend.app.Bill;

import static org.assertj.core.api.Assertions.assertThat;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.Test;

/**
 * T-01：BR-02 繳費單沒有填繳費期限時，期限預設為建立時間＋7 天。
 *
 * <p>不依賴「現在幾點」：以呼叫前後的時間為區間，並保留 1 分鐘緩衝。
 */
class BillPaymentDeadlineDefaultTest {

    @Test
    void BR02_missing_deadline_defaults_to_creation_plus_7_days() {
        Bill bill = new Bill();
        bill.setPaymentDeadline(null);
        LocalDateTime before = LocalDateTime.now();

        bill.prePersistBillDefaults();

        LocalDateTime after = LocalDateTime.now();
        // 預期：建立時間 + 7 天（建立時間落在 before～after 之間），緩衝 1 分鐘
        assertThat(bill.getPaymentDeadline())
            .isAfterOrEqualTo(before.plusDays(7).minusMinutes(1))
            .isBeforeOrEqualTo(after.plusDays(7).plusMinutes(1));
    }

    @Test
    void BR02_given_deadline_is_kept() {
        LocalDateTime given = LocalDateTime.now().plusDays(30).truncatedTo(ChronoUnit.MINUTES);
        Bill bill = new Bill();
        bill.setPaymentDeadline(given);

        bill.prePersistBillDefaults();

        assertThat(bill.getPaymentDeadline()).isEqualTo(given);
    }

    @Test
    void BR02_new_bill_defaults_to_unpaid_and_not_notified() {
        Bill bill = new Bill();
        bill.setStatus(null);
        bill.setBranchNotified(null);
        bill.setParentNotified(null);

        bill.prePersistBillDefaults();

        assertThat(bill.getStatus()).isEqualTo(Bill.BillStatus.未繳費);
        assertThat(bill.getBranchNotified()).isFalse();
        assertThat(bill.getParentNotified()).isFalse();
    }
}
