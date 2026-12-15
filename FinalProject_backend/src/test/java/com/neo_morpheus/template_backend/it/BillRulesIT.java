package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.neo_morpheus.template_backend.app.Bill.BillAutoAddScheduler;
import com.neo_morpheus.template_backend.app.Bill.BillService;
import com.neo_morpheus.template_backend.app.Bill.Domain.Dto.BillStatViewModal;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.Domain.StudentCourseBalance;
import com.neo_morpheus.template_backend.app.StudentCourseBalance.StudentCourseBalanceRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * T-10（真資料庫）：BR-02、BR-03、BR-04；T-13：BR-04 自動開單排程。
 *
 * <p>BR-04 決策表（條件 4 個，2⁴ = 16 列）：C1 續讀、C2 已購 &gt; 0、C3 剩餘 &gt; 0、C4 剩餘 ≤ 已購 × 25%。
 * 只有 R1（Y,Y,Y,Y）是候選。矛盾而無法建立資料的 4 列記錄於「測試結果彙整」的決策表，
 * 這裡建立其餘 12 列加上 25%／25.01% 兩個邊界。
 */
class BillRulesIT extends AbstractIntegrationIT {
    @Autowired BillService billService;
    @Autowired StudentCourseBalanceRepository balances;
    @Autowired BillAutoAddScheduler autoAddScheduler;

    private TestData data;

    @BeforeEach
    void setup() {
        data = new TestData(api(adminToken()), jdbc);
    }

    // ------------------------------------------------------------------ BR-02

    @Test
    void BR02_bill_created_without_deadline_gets_creation_time_plus_7_days() {
        UUID dept = data.createBranchDept();
        UUID student = data.createStudent(dept);

        UUID bill = data.createBill(student, 4);

        Map<String, Object> row = jdbc.queryForMap(
            "select created_at, payment_deadline from bill where id = ?", bill);
        LocalDateTime createdAt = ((Timestamp) row.get("created_at")).toLocalDateTime();
        LocalDateTime deadline = ((Timestamp) row.get("payment_deadline")).toLocalDateTime();
        // 期限 = 建立時間 + 7 天（兩者在同一次 INSERT 前後取得，容許 1 分鐘誤差）
        assertThat(Duration.between(createdAt.plusDays(7), deadline).abs()).isLessThan(Duration.ofMinutes(1));
    }

    // ------------------------------------------------------------------ BR-03

    @Test
    void BR03_expiring_soon_and_expired_counts_with_minute_buffers() {
        UUID dept = data.createBranchDept();
        UUID student = data.createStudent(dept);
        LocalDateTime now = LocalDateTime.now();
        UUID soonInside = data.createBill(student, 4);   // 未繳費，現在 + 3 天 − 1 分 → 即將到期
        UUID soonOutside = data.createBill(student, 4);  // 未繳費，現在 + 3 天 + 1 分 → 不算即將到期
        UUID overdue = data.createBill(student, 4);      // 未繳費，現在 − 1 分 → 已過期
        UUID paid = data.createBill(student, 4);         // 已繳費，現在 + 1 天 → 兩者都不算
        assertThat(data.confirmPayment(paid).status()).isEqualTo(200);
        setDeadline(soonInside, now.plusDays(3).minusMinutes(1));
        setDeadline(soonOutside, now.plusDays(3).plusMinutes(1));
        setDeadline(overdue, now.minusMinutes(1));
        setDeadline(paid, now.plusDays(1));

        BillStatViewModal stat = asAdminInScope(List.of(dept), billService::getStat);

        assertThat(stat.countOfNotPaid()).isEqualTo(3);
        assertThat(stat.countOfExpiredSoon()).as("即將到期").isEqualTo(1);
        assertThat(stat.countOfExpired()).as("已過期").isEqualTo(1);
        assertThat(stat.countOfPaid()).isEqualTo(1);

        // 列表篩選與統計一致
        var admin = api(adminToken());
        var soonList = admin.get("/api/bills?studentId=" + student + "&isExpiredSoon=true&size=50");
        var expiredList = admin.get("/api/bills?studentId=" + student + "&isExpired=true&size=50");
        assertThat(soonList.<List<String>>json("$.data.content[*].id")).containsExactly(soonInside.toString());
        assertThat(expiredList.<List<String>>json("$.data.content[*].id")).containsExactly(overdue.toString());
    }

    // ------------------------------------------------------------------ BR-04

    @Test
    void BR04_auto_bill_candidates_follow_16_row_decision_table_and_25_percent_boundary() {
        UUID dept = data.createBranchDept();
        // 列 → {續讀, 已購, 剩餘, 預期是否候選}
        Map<String, Object[]> rows = new LinkedHashMap<>();
        rows.put("R01 Y,Y,Y,Y", new Object[] { true, "12.00", "2.00", true });
        rows.put("R02 Y,Y,Y,N", new Object[] { true, "12.00", "6.00", false });
        rows.put("R03 Y,Y,N,Y", new Object[] { true, "12.00", "0.00", false });
        rows.put("R05 Y,N,Y,N", new Object[] { true, "0.00", "1.00", false });
        rows.put("R07 Y,N,N,Y", new Object[] { true, "0.00", "0.00", false });
        rows.put("R08 Y,N,N,N", new Object[] { true, "-4.00", "-0.50", false });
        rows.put("R09 N,Y,Y,Y", new Object[] { false, "12.00", "2.00", false });
        rows.put("R10 N,Y,Y,N", new Object[] { false, "12.00", "6.00", false });
        rows.put("R11 N,Y,N,Y", new Object[] { false, "12.00", "0.00", false });
        rows.put("R13 N,N,Y,N", new Object[] { false, "0.00", "1.00", false });
        rows.put("R15 N,N,N,Y", new Object[] { false, "0.00", "0.00", false });
        rows.put("R16 N,N,N,N", new Object[] { false, "-4.00", "-0.50", false });
        // 邊界：剩餘剛好 25%（12 × 0.25 = 3.00）→ 候選；25.01%（100 × 0.2501 = 25.01）→ 不是
        rows.put("B1 剛好 25%", new Object[] { true, "12.00", "3.00", true });
        rows.put("B2 25.01%", new Object[] { true, "100.00", "25.01", false });

        Map<UUID, String> rowByStudent = new LinkedHashMap<>();
        for (Map.Entry<String, Object[]> row : rows.entrySet()) {
            UUID student = data.createStudent(dept);
            jdbc.update("update student set is_continuing = ? where id = ?", row.getValue()[0], student);
            insertBalance(student, (String) row.getValue()[1], (String) row.getValue()[2]);
            rowByStudent.put(student, row.getKey());
        }

        List<StudentCourseBalance> candidates = balances.findAutoBillCandidates(
            BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), new BigDecimal("0.25"));

        Set<String> candidateRows = candidates.stream()
            .map(c -> rowByStudent.get(c.getStudentId()))
            .filter(java.util.Objects::nonNull)
            .collect(Collectors.toCollection(java.util.TreeSet::new));
        Set<String> expected = rows.entrySet().stream()
            .filter(e -> (Boolean) e.getValue()[3])
            .map(Map.Entry::getKey)
            .collect(Collectors.toCollection(java.util.TreeSet::new));
        assertThat(candidateRows).isEqualTo(expected);
        assertThat(candidateRows).containsExactlyInAnyOrder("R01 Y,Y,Y,Y", "B1 剛好 25%");

        // 分部範圍版本（手動觸發 /auto-add/trigger 使用）結果相同
        List<StudentCourseBalance> scoped = balances.findAutoBillCandidatesByDeptIds(
            Set.of(dept), BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), new BigDecimal("0.25"));
        assertThat(scoped.stream().map(c -> rowByStudent.get(c.getStudentId())).toList())
            .containsExactlyInAnyOrder("R01 Y,Y,Y,Y", "B1 剛好 25%");
    }

    // ------------------------------------------------------------------ T-13 排程

    @Test
    void T13_BR04_daily_scheduler_creates_one_unpaid_bill_for_candidate_and_does_not_duplicate() {
        UUID dept = data.createBranchDept();
        UUID student = data.createStudent(dept);
        UUID paidBill = data.createBill(student, 8);
        assertThat(data.confirmPayment(paidBill).status()).isEqualTo(200);
        // 已購 8 堂 × 1.5 = 12 小時；把剩餘時數設為 3（= 25%），使其成為候選
        jdbc.update("""
            update student_course_balance set consumed_hours = 9.00, remaining_hours = 3.00
            where student_id = ? and subject_id = ? and teaching_method_id = ?
            """, student, data.subjectId, data.teachingMethodId);
        String previous = jdbc.queryForObject("select value from master_data where name = 'AUTO_ADD_BILL'", String.class);
        jdbc.update("update master_data set value = 'true' where name = 'AUTO_ADD_BILL'");
        try {
            autoAddScheduler.runDaily();
            autoAddScheduler.runDaily();
        } finally {
            jdbc.update("update master_data set value = ? where name = 'AUTO_ADD_BILL'", previous);
        }

        List<Map<String, Object>> autoBills = jdbc.queryForList("""
            select b.id, b.status, bi.number_of_classes, bi.subject, bi.teaching_method
            from bill b join bill_item bi on bi.bill_id = b.id
            where b.student = ? and b.comment = 'AUTO_ADD_BILL' and b.is_deleted = false
            """, student);
        // 只開一張（第二次執行因已有未繳費單而略過），沿用前一張的堂數、科目、授課方式，狀態為未繳費
        assertThat(autoBills).hasSize(1);
        assertThat(autoBills.get(0).get("status")).isEqualTo("未繳費");
        assertThat(autoBills.get(0).get("number_of_classes")).isEqualTo(8);
        assertThat(autoBills.get(0).get("subject")).isEqualTo(data.subjectId);
        assertThat(autoBills.get(0).get("teaching_method")).isEqualTo(data.teachingMethodId);
        // BR-05：未繳費的自動繳費單不增加已購時數
        BigDecimal purchased = jdbc.queryForObject("""
            select purchased_hours from student_course_balance
            where student_id = ? and subject_id = ? and teaching_method_id = ?
            """, BigDecimal.class, student, data.subjectId, data.teachingMethodId);
        assertThat(purchased).isEqualByComparingTo("12");
    }

    @Test
    void T13_BR04_scheduler_does_nothing_when_auto_add_bill_is_disabled() {
        UUID dept = data.createBranchDept();
        UUID student = data.createStudent(dept);
        UUID paidBill = data.createBill(student, 8);
        data.confirmPayment(paidBill);
        jdbc.update("""
            update student_course_balance set consumed_hours = 10.50, remaining_hours = 1.50
            where student_id = ?
            """, student);
        jdbc.update("update master_data set value = 'false' where name = 'AUTO_ADD_BILL'");

        autoAddScheduler.runDaily();

        Integer autoBills = jdbc.queryForObject(
            "select count(*) from bill where student = ? and comment = 'AUTO_ADD_BILL'", Integer.class, student);
        assertThat(autoBills).isZero();
    }

    private void setDeadline(UUID billId, LocalDateTime deadline) {
        jdbc.update("update bill set payment_deadline = ? where id = ?", Timestamp.valueOf(deadline), billId);
    }

    private void insertBalance(UUID student, String purchased, String remaining) {
        BigDecimal p = new BigDecimal(purchased);
        BigDecimal r = new BigDecimal(remaining);
        jdbc.update("""
            insert into student_course_balance (id, student_id, subject_id, teaching_method_id,
              purchased_hours, consumed_hours, remaining_hours, created_at, created_by, updated_at, updated_by, is_deleted)
            values (?, ?, ?, ?, ?, ?, ?, now(), ?, now(), ?, false)
            """, UUID.randomUUID(), student, data.subjectId, data.teachingMethodId, p, p.subtract(r), r,
            SEED_ADMIN_ID, SEED_ADMIN_ID);
    }

    @SuppressWarnings("unused")
    private static List<String> list(String... values) {
        return new ArrayList<>(List.of(values));
    }
}
