package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * T-11 泳道流程整合：每條流程從 API 進入，最後檢查 API 回應與資料庫狀態。
 *
 * <ol>
 *   <li>開單 → 收款 → 已購時數增加 → 排課 → 點名 → 時數扣除（UC-01、02、03、04）</li>
 *   <li>總部通知分部 → 分部查看通知 → 分部通知家長（UC-16、17、15）</li>
 *   <li>學年轉換：學生升到下一年級，第二次執行被拒（UC-05、BR-09）— 見 SemesterTransferIT</li>
 * </ol>
 * 每堂 1.5 小時（種子 CLASS_HOURS）。
 */
class SwimlaneFlowIT extends AbstractIntegrationIT {
    private TestData data;
    private ApiClient admin;

    @BeforeEach
    void setup() {
        admin = api(adminToken());
        data = new TestData(admin, jdbc);
    }

    @Test
    void Flow1_UC01_02_03_04_bill_payment_scheduling_attendance_consumes_hours() {
        // Given 分部學生
        UUID dept = data.createBranchDept();
        UUID student = data.createStudent(dept);
        UUID teacher = data.createTeacher();

        // When UC-01 開立 2 堂的繳費單 Then 未繳費不計入已購（BR-05）
        UUID bill = data.createBill(student, 2);
        assertThat(purchased(student)).isEqualByComparingTo("0");
        var noQuota = createCourse(student, teacher, LocalDate.now().plusDays(7));
        assertThat(noQuota.status()).as("未繳費不可排課（BR-06）").isEqualTo(400);

        // When UC-02 確認收款 Then 已購 2 × 1.5 = 3 小時，流水帳 +3
        var paid = data.confirmPayment(bill);
        assertThat(paid.status()).as(paid.toString()).isEqualTo(200);
        assertThat(paid.<String>json("$.data.status")).isEqualTo("已繳費");
        assertThat(purchased(student)).isEqualByComparingTo("3");
        assertThat(ledgerTotal(student)).isEqualByComparingTo("3");

        // When UC-03 排兩堂 90 分鐘的課 Then 成功；第三堂額度不足 → 400（BR-06）
        var course1 = createCourse(student, teacher, LocalDate.now().plusDays(7));
        var course2 = createCourse(student, teacher, LocalDate.now().plusDays(14));
        assertThat(course1.status()).as(course1.toString()).isEqualTo(200);
        assertThat(course2.status()).as(course2.toString()).isEqualTo(200);
        var course3 = createCourse(student, teacher, LocalDate.now().plusDays(21));
        assertThat(course3.status()).as(course3.toString()).isEqualTo(400);
        assertThat(course3.<String>json("$.message")).contains("額度不足");

        // When UC-04 第一堂點名 1.5 小時 Then 已消耗 1.5、剩餘 1.5，流水帳 3 − 1.5 = 1.5
        var attendance = admin.put("/api/course/attendance", """
            {"courseId":"%s","updates":[
              {"type":"Teacher","personId":"%s","status":"出席","hours":1.5},
              {"type":"Student","personId":"%s","status":"出席","hours":1.5}]}
            """.formatted(course1.id(), teacher, student));
        assertThat(attendance.status()).as(attendance.toString()).isEqualTo(200);
        assertThat(jdbc.queryForObject("""
            select consumed_hours from student_course_balance where student_id = ? and is_deleted = false
            """, BigDecimal.class, student)).isEqualByComparingTo("1.5");
        assertThat(jdbc.queryForObject("""
            select remaining_hours from student_course_balance where student_id = ? and is_deleted = false
            """, BigDecimal.class, student)).isEqualByComparingTo("1.5");
        assertThat(ledgerTotal(student)).isEqualByComparingTo("1.5");
        assertThat(jdbc.queryForObject("select remaining_classes from student where id = ?", BigDecimal.class, student))
            .isEqualByComparingTo("1.5");

        // 點名超過課程時長 → 400，資料不變（BR-07）
        var tooLong = admin.put("/api/course/attendance", """
            {"courseId":"%s","updates":[{"type":"Student","personId":"%s","status":"出席","hours":2}]}
            """.formatted(course2.id(), student));
        assertThat(tooLong.status()).isEqualTo(400);
        assertThat(ledgerTotal(student)).isEqualByComparingTo("1.5");
    }

    @Test
    void Flow2_UC16_17_15_headquarters_notifies_branch_then_branch_notifies_parent() throws Exception {
        // Given 分部、分部學生與一張繳費單；分部助理帳號（隨機密碼）
        UUID dept = data.createBranchDept();
        UUID student = data.createStudent(dept);
        UUID bill = data.createBill(student, 4);
        var branchAccount = data.createAccount(dept, List.of("BILL:READ", "BILL:UPDATE", "STUDENT:READ"));
        var login = data.login("http://localhost:" + port, branchAccount);
        assertThat(login.status()).isEqualTo(200);
        ApiClient branch = api(login.json("$.data.accessToken"));
        long mailsBefore = mailCount();

        // 總部尚未通知分部：分部通知家長 → 400（BR-08）
        var early = branch.post("/api/bills/message/parents", "{\"idList\":[\"" + bill + "\"]}");
        assertThat(early.status()).as(early.toString()).isEqualTo(400);
        assertThat(early.<String>json("$.message")).contains("尚未通知分部");

        // 分部不能自己「通知分部」（只有總部可以投遞）→ 403
        var branchNotify = branch.post("/api/bills/message/department", "{\"idList\":[\"" + bill + "\"]}");
        assertThat(branchNotify.status()).as(branchNotify.toString()).isEqualTo(403);

        // When UC-16 總部通知分部
        var notify = admin.post("/api/bills/message/department", "{\"idList\":[\"" + bill + "\"]}");
        assertThat(notify.status()).as(notify.toString()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select branch_notified from bill where id = ?", Boolean.class, bill)).isTrue();
        assertThat(jdbc.queryForObject(
            "select count(*) from bill_department_notification where bill_id = ?", Integer.class, bill)).isEqualTo(1);

        // Then UC-17 分部在通知收件匣看到這張繳費單
        var inbox = branch.get("/api/bills/message/department/inbox");
        assertThat(inbox.status()).as(inbox.toString()).isEqualTo(200);
        assertThat(inbox.<List<String>>json("$.data[*].billId")).contains(bill.toString());

        // When UC-15 分部取得家長訊息並通知家長 Then 標記已通知家長
        // （全新資料庫沒有家長訊息範本，見 DEF-02；這裡由總部管理員先在主檔建立，如同上線前的設定步驟）
        ensureParentMessageTemplate();
        var message = branch.get("/api/bills/" + bill + "/message/parents");
        assertThat(message.status()).as(message.toString()).isEqualTo(200);
        assertThat(message.<String>json("$.data")).isNotBlank();
        var parents = branch.post("/api/bills/message/parents", "{\"idList\":[\"" + bill + "\"]}");
        assertThat(parents.status()).as(parents.toString()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select parent_notified from bill where id = ?", Boolean.class, bill)).isTrue();

        // 通知流程不寄 Email（家長訊息由分部複製後自行傳送）：Mailpit 沒有新郵件
        assertThat(mailCount()).isEqualTo(mailsBefore);
    }

    @Test
    void Flow2b_UC06_password_reset_mail_is_delivered_to_mailpit_only() throws Exception {
        // 系統唯一寄信的流程：忘記密碼。用來驗證郵件只送到本機 Mailpit。
        UUID dept = data.createBranchDept();
        var account = data.createAccount(dept, List.of("STUDENT:READ"));
        String email = "e2e-" + UUID.randomUUID().toString().substring(0, 8) + "@example.test";
        jdbc.update("update \"user\" set email = ? where id = ?", email, account.userId());
        long before = mailCount();

        var send = new ApiClient("http://localhost:" + port, null)
            .get("/api/auth/password/change/code?mail=" + email);

        assertThat(send.status()).as(send.toString()).isEqualTo(200);
        assertThat(mailCount()).isEqualTo(before + 1);
        String latest = mailpit("/api/v1/messages?limit=1");
        assertThat(latest).contains(email);
    }

    @Test
    void DEF02_liquibase_seeds_parent_payment_message_template() throws Exception {
        // UC-15 的前置條件：家長訊息範本存在。全新資料庫只有 Liquibase 資料，因此範本必須由 changelog 建立。
        var resolver = new org.springframework.core.io.support.PathMatchingResourcePatternResolver();
        boolean seeded = false;
        for (var resource : resolver.getResources("classpath:/db/changelogs/*.xml")) {
            String xml = new String(resource.getInputStream().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
            seeded |= xml.contains("PARENT_PAYMENT_MESSAGE");
        }
        assertThat(seeded).isTrue();
        // 容器資料庫只跑過 Liquibase：範本確實存在，且含三個替換欄位
        String template = jdbc.queryForObject(
            "select value from master_data where name = 'PARENT_PAYMENT_MESSAGE' and is_deleted = false", String.class);
        assertThat(template).contains("{{date}}", "{{countOfClasses}}", "{{fee}}");
    }

    private void ensureParentMessageTemplate() {
        Integer exists = jdbc.queryForObject(
            "select count(*) from master_data where name = 'PARENT_PAYMENT_MESSAGE' and is_deleted = false", Integer.class);
        if (exists == 0) {
            var created = admin.post("/api/master-data", """
                {"name":"PARENT_PAYMENT_MESSAGE","value":"測試-家長您好，請於{{date}}前繳交{{countOfClasses}}堂學費{{fee}}元。",
                 "description":"整合測試建立"}
                """);
            assertThat(created.status()).as(created.toString()).isEqualTo(200);
        }
    }

    private ApiClient.Response createCourse(UUID student, UUID teacher, LocalDate date) {
        return admin.post("/api/course", """
            {"type":"others","subjectId":"%s","teachingMethodId":"%s","date":"%s","startTime":"17:00",
             "endTime":"18:30","comment":"測試-排課","teacherId":"%s","studentIdList":["%s"]}
            """.formatted(data.subjectId, data.teachingMethodId, date, teacher, student));
    }

    private BigDecimal purchased(UUID student) {
        List<BigDecimal> values = jdbc.queryForList("""
            select purchased_hours from student_course_balance where student_id = ? and is_deleted = false
            """, BigDecimal.class, student);
        return values.isEmpty() ? BigDecimal.ZERO : values.get(0);
    }

    private BigDecimal ledgerTotal(UUID student) {
        return jdbc.queryForObject(
            "select coalesce(sum(delta_hours), 0) from student_class_balance_ledger where student_id = ?",
            BigDecimal.class, student);
    }

    private long mailCount() throws Exception {
        String body = mailpit("/api/v1/messages?limit=1");
        return ((Number) com.jayway.jsonpath.JsonPath.read(body, "$.total")).longValue();
    }

    private static String mailpit(String path) throws Exception {
        URI uri = URI.create("http://" + MAILPIT.getHost() + ":" + MAILPIT.getMappedPort(8025) + path);
        return HttpClient.newHttpClient()
            .send(HttpRequest.newBuilder(uri).GET().build(), HttpResponse.BodyHandlers.ofString())
            .body();
    }
}
