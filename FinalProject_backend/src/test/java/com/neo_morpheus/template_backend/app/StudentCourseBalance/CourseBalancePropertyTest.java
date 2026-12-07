package com.neo_morpheus.template_backend.app.StudentCourseBalance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Example;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import net.jqwik.api.constraints.IntRange;
import net.jqwik.api.constraints.Size;

/**
 * T-03 Property-based＋T-01 邊界值：BR-05、BR-06。
 *
 * <ul>
 *   <li>BR-05：未繳費不計入已購；收款後增加；改回未繳費要扣回。任意一串「開單 → 收款 → 改回未繳」後，
 *       已購時數與流水帳加總都回到起始值。</li>
 *   <li>BR-06：可排時數＝已購 − 已消耗 − 已預約未點名；任意一串預約操作，成功預約的時數總和 ≤ 已購 − 已消耗。</li>
 * </ul>
 * 每堂 1.5 小時（BalanceFakes.CLASS_HOURS）。
 */
class CourseBalancePropertyTest {

    // ------------------------------------------------------------------ BR-05

    @Property(tries = 200)
    void BR05_open_pay_revert_sequence_returns_purchased_hours_to_start(
        @ForAll @Size(max = 3) List<@IntRange(min = 1, max = 48) Integer> initialPaidClasses,
        @ForAll @Size(min = 1, max = 6) List<@IntRange(min = 1, max = 48) Integer> newBillClasses
    ) {
        BalanceFakes f = new BalanceFakes();
        for (int classes : initialPaidClasses) {
            Bill paid = f.newBill(classes);
            paid.setStatus(Bill.BillStatus.已繳費);
            f.balanceService.syncForBill(null, paid);
            f.ledgerService.syncBillBalance(paid, 1);
        }
        BigDecimal purchasedAtStart = f.purchasedHours();
        BigDecimal ledgerAtStart = f.ledgerTotal();

        for (int classes : newBillClasses) {
            // 開單：未繳費不計入已購
            Bill bill = f.newBill(classes);
            f.balanceService.syncForBill(null, bill);
            f.ledgerService.syncBillBalance(bill, 1);
            assertThat(f.purchasedHours()).isEqualByComparingTo(purchasedAtStart);
            assertThat(f.ledgerTotal()).isEqualByComparingTo(ledgerAtStart);

            // 收款：已購增加 堂數 × 1.5
            Bill beforePay = f.snapshot(bill);
            bill.setStatus(Bill.BillStatus.已繳費);
            f.balanceService.syncForBill(beforePay, bill);
            f.ledgerService.syncBillBalance(bill, 2);
            BigDecimal added = BalanceFakes.CLASS_HOURS.multiply(BigDecimal.valueOf(classes));
            assertThat(f.purchasedHours()).isEqualByComparingTo(purchasedAtStart.add(added));
            assertThat(f.ledgerTotal()).isEqualByComparingTo(ledgerAtStart.add(added));

            // 改回未繳：扣回
            Bill beforeRevert = f.snapshot(bill);
            bill.setStatus(Bill.BillStatus.未繳費);
            f.balanceService.syncForBill(beforeRevert, bill);
            f.ledgerService.syncBillBalance(bill, 3);
            assertThat(f.purchasedHours()).isEqualByComparingTo(purchasedAtStart);
            assertThat(f.ledgerTotal()).isEqualByComparingTo(ledgerAtStart);
        }
        // 學生剩餘時數欄位與流水帳一致
        if (f.student.getRemainingClasses() != null) {
            assertThat(f.student.getRemainingClasses()).isEqualByComparingTo(ledgerAtStart);
        }
    }

    @Example
    void BR05_unpaid_bill_is_not_counted_until_payment_confirmed() {
        BalanceFakes f = new BalanceFakes();
        Bill bill = f.newBill(8);
        f.balanceService.syncForBill(null, bill);
        f.ledgerService.syncBillBalance(bill, 1);
        // 未繳費：已購 0、流水帳 0
        assertThat(f.purchasedHours()).isEqualByComparingTo("0");
        assertThat(f.ledgerTotal()).isEqualByComparingTo("0");

        Bill before = f.snapshot(bill);
        bill.setStatus(Bill.BillStatus.已繳費);
        f.balanceService.syncForBill(before, bill);
        f.ledgerService.syncBillBalance(bill, 2);
        // 收款後：8 堂 × 1.5 = 12 小時
        assertThat(f.purchasedHours()).isEqualByComparingTo("12");
        assertThat(f.ledgerTotal()).isEqualByComparingTo("12");
        assertThat(f.student.getRemainingClasses()).isEqualByComparingTo("12");
    }

    // ------------------------------------------------------------------ BR-06 Property

    @Property(tries = 200)
    void BR06_successful_reservations_never_exceed_purchased_minus_consumed(
        @ForAll @IntRange(min = 0, max = 10) int paidClasses,
        @ForAll @IntRange(min = 0, max = 4) int consumedClasses,
        @ForAll("durations") List<Integer> requestedMinutes
    ) {
        BalanceFakes f = new BalanceFakes();
        Bill paid = f.newBill(Math.max(paidClasses, 1));
        if (paidClasses > 0) {
            paid.setStatus(Bill.BillStatus.已繳費);
        }
        // 已消耗：先排再點名完整一堂（90 分鐘），只在額度內才建立
        int consumed = Math.min(consumedClasses, paidClasses);
        for (int i = 0; i < consumed; i++) {
            f.register(f.reserve(90), "1.5");
        }
        BigDecimal purchasedMinutes = BigDecimal.valueOf(paidClasses * 90L);
        BigDecimal consumedMinutes = BigDecimal.valueOf(consumed * 90L);

        long reservedMinutes = 0;
        for (int minutes : requestedMinutes) {
            try {
                f.requireScheduling(minutes, null);
                f.reserve(minutes);
                reservedMinutes += minutes;
            } catch (IllegalArgumentException rejected) {
                assertThat(rejected).hasMessageContaining("額度不足");
            }
        }
        assertThat(BigDecimal.valueOf(reservedMinutes)).isLessThanOrEqualTo(purchasedMinutes.subtract(consumedMinutes));
    }

    @Provide
    Arbitrary<List<Integer>> durations() {
        return Arbitraries.of(30, 45, 60, 90, 120, 180).list().ofMinSize(1).ofMaxSize(12);
    }

    // ------------------------------------------------------------------ BR-06 邊界值（T-01：只補既有 CourseSchedulingQuotaTest 缺的）

    @Example
    void BR06_exactly_uses_up_after_consumed_and_reserved() {
        // 已購 3 堂 = 270 分；已消耗 1 堂 90 分；已預約未點名 1 堂 90 分 → 可排 270 − 90 − 90 = 90 分
        BalanceFakes f = paid(3);
        f.register(f.reserve(90), "1.5");
        f.reserve(90);

        assertThatCode(() -> f.requireScheduling(90, null)).as("剛好用完").doesNotThrowAnyException();
        f.reserve(90);
        assertThatThrownBy(() -> f.requireScheduling(90, null)).as("用完後再排")
            .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("額度不足");
    }

    @Example
    void BR06_one_class_short_is_rejected() {
        // 已購 2 堂 = 180 分；已預約 2 堂 → 可排 0；再排 1 堂（差 1 堂）→ 拒絕
        BalanceFakes f = paid(2);
        f.reserve(90);
        f.reserve(90);

        assertThatThrownBy(() -> f.requireScheduling(90, null))
            .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("額度不足");
    }

    @Example
    void BR06_one_minute_over_remaining_is_rejected() {
        // 已購 1 堂 = 90 分：排 90 分可以；排 91 分（超過 1 分鐘）拒絕
        BalanceFakes f = paid(1);

        assertThatCode(() -> f.requireScheduling(90, null)).doesNotThrowAnyException();
        assertThatThrownBy(() -> f.requireScheduling(91, null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Example
    void BR06_partially_registered_course_counts_registered_as_consumed_and_rest_as_reserved() {
        // 已購 2 堂 = 180 分；一堂 90 分的課點名 0.5 小時（30 分）→ 已消耗 30、已預約未點名 60 → 可排 90
        BalanceFakes f = paid(2);
        UUID course = f.reserve(90);
        f.register(course, "0.5");

        assertThatCode(() -> f.requireScheduling(90, null)).doesNotThrowAnyException();
        assertThatThrownBy(() -> f.requireScheduling(91, null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Example
    void BR06_editing_course_does_not_count_its_own_hours_and_delete_releases() {
        // 已購 1 堂，已預約該堂 → 編輯同一堂課（排除自己）可以；刪除後可以再排
        BalanceFakes f = paid(1);
        UUID course = f.reserve(90);
        assertThatCode(() -> f.requireScheduling(90, course)).doesNotThrowAnyException();
        assertThatThrownBy(() -> f.requireScheduling(90, null)).isInstanceOf(IllegalArgumentException.class);

        f.attends.removeIf(a -> a.getCourseId().equals(course));
        f.courses.remove(course);
        assertThatCode(() -> f.requireScheduling(90, null)).doesNotThrowAnyException();
    }

    // ------------------------------------------------------------------ BR-05／BR-06：額度紀錄的已購、已消耗、剩餘

    @Example
    void BR06_balance_record_keeps_purchased_and_tracks_consumed_and_remaining_after_attendance() {
        // 已購 2 堂 = 3 小時；點名 1 堂 1.5 小時 → 已消耗 1.5、剩餘 1.5
        BalanceFakes f = paid(2);
        f.balanceService.syncForBill(null, f.bills.get(0));
        UUID course = f.reserve(90);
        f.register(course, "1.5");

        f.balanceService.syncForCourseAttend(f.studentId, f.subjectId, f.methodId);

        var balance = f.balance(f.subjectId);
        assertThat(balance.getPurchasedHours()).isEqualByComparingTo("3");
        assertThat(balance.getConsumedHours()).isEqualByComparingTo("1.5");
        assertThat(balance.getRemainingHours()).isEqualByComparingTo("1.5");
    }

    @Example
    void BR06_fully_consumed_balance_still_reports_purchased_hours_and_zero_remaining() {
        // 已購 2 堂 = 3 小時，兩堂都點名 → 已購仍為 3、已消耗 3、剩餘 0（可排 0）
        BalanceFakes f = paid(2);
        f.register(f.reserve(90), "1.5");
        f.register(f.reserve(90), "1.5");

        f.balanceService.syncForCourseAttend(f.studentId, f.subjectId, f.methodId);

        var balance = f.balance(f.subjectId);
        assertThat(balance).isNotNull();
        assertThat(balance.getPurchasedHours()).isEqualByComparingTo("3");
        assertThat(balance.getConsumedHours()).isEqualByComparingTo("3");
        assertThat(balance.getRemainingHours()).isEqualByComparingTo("0");
        assertThatThrownBy(() -> f.requireScheduling(1, null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Example
    void BR04_balance_remembers_numbers_of_week_of_the_latest_paid_bill_by_creation_time() {
        // BR-04 自動開單沿用「最新一張」已繳費單的每週堂數；即使較舊的單據較晚寫入清單也一樣
        BalanceFakes f = new BalanceFakes();
        Bill newer = f.newBill(4);
        newer.setStatus(Bill.BillStatus.已繳費);
        newer.setCreatedAt(java.time.LocalDateTime.now());
        Bill older = f.newBill(4);
        older.setStatus(Bill.BillStatus.已繳費);
        older.setCreatedAt(java.time.LocalDateTime.now().minusDays(30));

        f.balanceService.syncForBill(null, older);

        assertThat(f.balance(f.subjectId).getLatestNumbersOfWeekId())
            .isEqualTo(newer.getItems().get(0).getNumbersOfWeek());
        // 兩張共 8 堂 × 1.5 = 12 小時
        assertThat(f.purchasedHours()).isEqualByComparingTo("12");
    }

    private BalanceFakes paid(int classes) {
        BalanceFakes f = new BalanceFakes();
        Bill bill = f.newBill(classes);
        bill.setStatus(Bill.BillStatus.已繳費);
        return f;
    }
}
