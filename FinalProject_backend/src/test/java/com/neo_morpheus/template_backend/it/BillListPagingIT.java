package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/**
 * NFR-01「列表一律分頁」：繳費單列表的分頁應在資料庫完成。
 * T-17 壓測發現繳費單列表延遲隨總筆數線性上升，後端每次都記錄 Hibernate HHH90003004
 * （分頁搭配集合抓取，改在記憶體分頁），依回歸原則建立重現測試。
 */
@ExtendWith(OutputCaptureExtension.class)
class BillListPagingIT extends AbstractIntegrationIT {

    private TestData data;
    private ApiClient admin;

    @BeforeEach
    void setup() {
        admin = api(adminToken());
        data = new TestData(admin, jdbc);
    }

    @Test
    void NFR01_bill_list_returns_one_page_of_the_requested_size() {
        var student = data.createStudent(HQ_DEPT_ID);
        List<String> billIds = new ArrayList<>();
        for (int i = 0; i < 11; i++) {
            billIds.add(data.createBill(student, 12).toString());
        }
        jdbc.update("update bill set created_at = timestamp '2026-01-01 00:00:00' where student = ?", student);
        billIds.sort(String::compareTo);

        String url = "/api/bills?sortBy=createdAt&direction=ASC&size=10&studentId=" + student;
        var first = admin.get(url + "&page=0");
        var second = admin.get(url + "&page=1");
        var empty = admin.get(url + "&page=2");

        assertThat(first.status()).as(first.toString()).isEqualTo(200);
        assertThat(second.status()).as(second.toString()).isEqualTo(200);
        assertThat(empty.status()).as(empty.toString()).isEqualTo(200);
        assertThat(first.<List<String>>json("$.data.content[*].id")).containsExactlyElementsOf(billIds.subList(0, 10));
        assertThat(second.<List<String>>json("$.data.content[*].id")).containsExactly(billIds.get(10));
        assertThat(empty.<List<String>>json("$.data.content[*].id")).isEmpty();
        for (var page : List.of(first, second, empty)) {
            assertThat(page.<Integer>json("$.data.totalElements")).isEqualTo(11);
        }
    }

    @Test
    void course_filter_counts_each_accessible_bill_once_and_keeps_all_items() {
        var branch = data.createBranchDept();
        var student = data.createStudent(branch);
        var outsideStudent = data.createStudent(data.createBranchDept());
        var otherSubject = jdbc.queryForObject(
            "select id from subject where is_deleted = false and id <> ? order by id limit 1",
            UUID.class,
            data.subjectId
        );
        var matched = admin.post("/api/bills", """
            {"studentId":"%s","proxyPayment":0,"depositPaid":0,"addtionalTakeOff":0,
             "billItems":[%s,%s,%s]}
            """.formatted(student, billItem(data.subjectId, 8), billItem(data.subjectId, 12), billItem(otherSubject, 4)));
        assertThat(matched.status()).as(matched.toString()).isEqualTo(200);
        var nonmatching = admin.post("/api/bills", """
            {"studentId":"%s","proxyPayment":0,"depositPaid":0,"addtionalTakeOff":0,
             "billItems":[%s]}
            """.formatted(student, billItem(otherSubject, 4)));
        assertThat(nonmatching.status()).as(nonmatching.toString()).isEqualTo(200);
        data.createBill(outsideStudent, 8);
        var account = data.createAccount(branch, List.of("BILL:READ"));
        var branchApi = api(jwtUtils.generateAccessToken(account.userId()));

        var page = branchApi.get("/api/bills?page=0&size=1&subjectId=" + data.subjectId);

        assertThat(page.status()).as(page.toString()).isEqualTo(200);
        assertThat(page.<List<String>>json("$.data.content[*].id")).containsExactly(matched.id());
        assertThat(page.<Integer>json("$.data.totalElements")).isEqualTo(1);
        assertThat(page.<List<Integer>>json("$.data.content[0].billItems[*].numberOfClasses")).containsExactlyInAnyOrder(8, 12, 4);
    }

    private String billItem(UUID subjectId, int classes) {
        return """
            {"subjectId":"%s","teachingMethodId":"%s","numbersOfWeekId":"%s",
             "teacherLevel":{"%s":1},"numberOfClassesId":%d,"tuitionFee":1000,"supplementFee":200}
            """.formatted(subjectId, data.teachingMethodId, data.weeklyOnceId, data.teacherLevelId, classes);
    }

    @Test
    void DEF09_bill_list_is_paged_in_the_database_not_in_memory(CapturedOutput output) {
        // Given 至少 11 張繳費單
        var student = data.createStudent(HQ_DEPT_ID);
        for (int i = 0; i < 11; i++) {
            data.createBill(student, 12);
        }
        int before = output.getOut().length();

        // When 查第 1 頁
        var page = admin.get("/api/bills?page=0&size=10");

        // Then 分頁在資料庫完成，Hibernate 不需要在記憶體分頁
        assertThat(page.status()).as(page.toString()).isEqualTo(200);
        assertThat(output.getOut().substring(before)).doesNotContain("HHH90003004");
    }
}
