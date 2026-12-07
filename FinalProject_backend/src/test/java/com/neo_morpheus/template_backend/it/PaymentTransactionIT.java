package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;

import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.StudentClassBalanceLedgerService;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

/**
 * T-10：BR-05／NFR-04 確認收款後，已購時數與流水帳在同一交易內更新；模擬中途失敗時兩者都不會寫入。
 *
 * <p>以 Spy 讓「流水帳同步」在額度同步之後丟出例外，模擬交易中途失敗；被測物 BillService 本身未被替換。
 */
class PaymentTransactionIT extends AbstractIntegrationIT {
    @MockitoSpyBean StudentClassBalanceLedgerService ledgerService;

    @AfterEach
    void restoreSpy() {
        doCallRealMethod().when(ledgerService).syncBillBalance(any(), anyInt());
    }

    @Test
    void BR05_confirm_payment_updates_balance_and_ledger_together() {
        ApiClient admin = api(adminToken());
        TestData data = new TestData(admin, jdbc);
        UUID student = data.createStudent(data.createBranchDept());
        UUID bill = data.createBill(student, 6);

        var paid = data.confirmPayment(bill);

        assertThat(paid.status()).isEqualTo(200);
        // 6 堂 × 1.5 = 9 小時：額度、流水帳、學生剩餘時數三者一致
        assertThat(purchased(student)).isEqualByComparingTo("9");
        assertThat(ledger(student)).isEqualByComparingTo("9");
        assertThat(jdbc.queryForObject("select remaining_classes from student where id = ?", BigDecimal.class, student))
            .isEqualByComparingTo("9");
    }

    @Test
    void NFR04_failure_in_the_middle_of_confirm_payment_rolls_back_bill_balance_and_ledger() {
        ApiClient admin = api(adminToken());
        TestData data = new TestData(admin, jdbc);
        UUID student = data.createStudent(data.createBranchDept());
        UUID bill = data.createBill(student, 6);
        doThrow(new IllegalStateException("測試-模擬流水帳寫入失敗"))
            .when(ledgerService).syncBillBalance(any(), anyInt());

        var failed = data.confirmPayment(bill);

        assertThat(failed.status()).as(failed.toString()).isGreaterThanOrEqualTo(400);
        // 交易回滾：繳費單仍為未繳費，額度與流水帳都沒有寫入
        assertThat(jdbc.queryForObject("select status from bill where id = ?", String.class, bill)).isEqualTo("未繳費");
        assertThat(purchased(student)).isEqualByComparingTo("0");
        assertThat(ledger(student)).isEqualByComparingTo("0");
        Integer histories = jdbc.queryForObject(
            "select count(*) from bill_history where bill_id = ?", Integer.class, bill);
        assertThat(histories).as("只剩建立時的快照").isEqualTo(1);
    }

    private BigDecimal purchased(UUID student) {
        List<BigDecimal> values = jdbc.queryForList(
            "select purchased_hours from student_course_balance where student_id = ?", BigDecimal.class, student);
        return values.isEmpty() ? BigDecimal.ZERO : values.get(0);
    }

    private BigDecimal ledger(UUID student) {
        return jdbc.queryForObject(
            "select coalesce(sum(delta_hours), 0) from student_class_balance_ledger where student_id = ?",
            BigDecimal.class, student);
    }
}
