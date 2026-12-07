package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.neo_morpheus.template_backend.app.SemesterTransfer.SemesterTransferScheduler;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * UC-05／BR-09 學年轉換（真資料庫，從 API 進入）：
 * <ul>
 *   <li>T-11 泳道 3：學生升到下一年級，第二次執行被拒；分部帳號不能查看儀表板也不能觸發。</li>
 *   <li>T-12：兩個執行緒同時觸發，只能成功 1 次。</li>
 *   <li>T-13：排程依設定時間觸發；已到時間才執行，同年度只執行一次。</li>
 * </ul>
 * 學年轉換作用於全部學生，因此每個測試開始前清除本年度轉換紀錄，結束時還原排程設定，彼此不依賴執行順序。
 */
class SemesterTransferIT extends AbstractIntegrationIT {
    @Autowired SemesterTransferScheduler scheduler;
    private TestData data;
    private ApiClient admin;
    private String originalSchedule;
    private final int year = LocalDate.now().getYear();

    @BeforeEach
    void setup() {
        admin = api(adminToken());
        data = new TestData(admin, jdbc);
        jdbc.update("delete from semester_transfer_history where transfer_year = ?", year);
        originalSchedule = jdbc.queryForObject(
            "select value from master_data where name = 'SEMESTER_TRANSFER_DATE'", String.class);
    }

    @AfterEach
    void restore() {
        jdbc.update("update master_data set value = ? where name = 'SEMESTER_TRANSFER_DATE'", originalSchedule);
        jdbc.update("delete from semester_transfer_history where transfer_year = ?", year);
    }

    @Test
    void Flow3_UC05_manual_transfer_promotes_student_and_second_run_is_rejected() {
        // Given 一位位於「有下一年級」年級的學生
        UUID student = data.createStudent(data.createBranchDept());
        assertThat(gradeOf(student)).isEqualTo(data.gradeId);

        // When 總部手動觸發
        var first = admin.post("/api/semester-transfer/trigger", null);

        // Then 成功，學生升到下一年級，留下 MANUAL 紀錄
        assertThat(first.status()).as(first.toString()).isEqualTo(200);
        assertThat(first.<Integer>json("$.data.transferYear")).isEqualTo(year);
        assertThat(first.<String>json("$.data.triggerType")).isEqualTo("MANUAL");
        assertThat(gradeOf(student)).isEqualTo(data.nextGradeId);

        // When 同年度再執行一次 Then 400，學生不再升級
        var second = admin.post("/api/semester-transfer/trigger", null);
        assertThat(second.status()).as(second.toString()).isEqualTo(400);
        assertThat(second.<String>json("$.message")).contains("本年度已執行過");
        assertThat(gradeOf(student)).isEqualTo(data.nextGradeId);
        assertThat(historyCount()).isEqualTo(1);
    }

    @Test
    void BR09_branch_account_cannot_view_dashboard_or_trigger() {
        UUID dept = data.createBranchDept();
        var account = data.createAccount(dept, List.of("SEMESTER_TRANSFER:TRIGGER"));
        ApiClient branch = api(data.login("http://localhost:" + port, account).json("$.data.accessToken"));

        assertThat(branch.get("/api/semester-transfer").status()).isEqualTo(403);
        assertThat(branch.post("/api/semester-transfer/trigger", null).status()).isEqualTo(403);
        assertThat(historyCount()).isZero();
        // 總部可以查看儀表板
        assertThat(admin.get("/api/semester-transfer").status()).isEqualTo(200);
    }

    @Test
    void T12_two_concurrent_manual_triggers_succeed_only_once() throws Exception {
        UUID student = data.createStudent(data.createBranchDept());
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        List<Callable<Integer>> calls = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            calls.add(() -> {
                start.await();
                return admin.post("/api/semester-transfer/trigger", null).status();
            });
        }
        List<Future<Integer>> futures = new ArrayList<>();
        for (Callable<Integer> call : calls) {
            futures.add(pool.submit(call));
        }
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> future : futures) {
            statuses.add(future.get());
        }
        pool.shutdown();

        // 只能成功 1 次；另一次被拒。被拒的狀態碼可能是 400（循序檢查到已執行）或 500（同時進入後撞到
        // 資料庫唯一鍵 uk_semester_transfer_history_transfer_year）— 後者記在「規則疑義」
        assertThat(statuses).filteredOn(status -> status == 200).hasSize(1);
        assertThat(statuses).filteredOn(status -> status != 200).singleElement()
            .satisfies(status -> assertThat(status).isIn(400, 500));
        assertThat(historyCount()).isEqualTo(1);
        // 只升一級
        assertThat(gradeOf(student)).isEqualTo(data.nextGradeId);
    }

    @Test
    void T13_scheduler_runs_when_configured_time_has_passed_and_only_once_per_year() {
        UUID student = data.createStudent(data.createBranchDept());
        // 設定時間為今年 01-01 00:00（必定已過）：排程應執行一次，寫入 AUTOMATIC 紀錄
        jdbc.update("update master_data set value = '01-01T00:00' where name = 'SEMESTER_TRANSFER_DATE'");

        scheduler.triggerIfDue();
        scheduler.triggerIfDue();

        assertThat(historyCount()).isEqualTo(1);
        assertThat(jdbc.queryForObject(
            "select trigger_type from semester_transfer_history where transfer_year = ?", String.class, year))
            .isEqualTo("AUTOMATIC");
        assertThat(gradeOf(student)).isEqualTo(data.nextGradeId);
        // 排程執行過後，同年度手動觸發也被拒
        assertThat(admin.post("/api/semester-transfer/trigger", null).status()).isEqualTo(400);
    }

    @Test
    void T13_scheduler_does_nothing_before_configured_time() {
        UUID student = data.createStudent(data.createBranchDept());
        // 設定時間為今年 12-31 23:59：除非剛好在跨年前一分鐘執行，否則尚未到期（保留 1 分鐘緩衝）
        org.junit.jupiter.api.Assumptions.assumeTrue(
            java.time.LocalDateTime.now().isBefore(LocalDate.of(year, 12, 31).atTime(23, 58)));
        jdbc.update("update master_data set value = '12-31T23:59' where name = 'SEMESTER_TRANSFER_DATE'");

        scheduler.triggerIfDue();

        assertThat(historyCount()).isZero();
        assertThat(gradeOf(student)).isEqualTo(data.gradeId);
    }

    private UUID gradeOf(UUID student) {
        return jdbc.queryForObject("select grade_id from student where id = ?", UUID.class, student);
    }

    private int historyCount() {
        return jdbc.queryForObject(
            "select count(*) from semester_transfer_history where transfer_year = ?", Integer.class, year);
    }
}
