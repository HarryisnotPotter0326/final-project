package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Disabled;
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
        // Given 至少 11 張繳費單
        var student = data.createStudent(HQ_DEPT_ID);
        for (int i = 0; i < 11; i++) {
            data.createBill(student, 12);
        }

        // When 查第 1 頁、每頁 10 筆
        var page = admin.get("/api/bills?page=0&size=10");

        // Then 只回 10 筆
        assertThat(page.status()).as(page.toString()).isEqualTo(200);
        List<Object> content = page.json("$.data.content");
        assertThat(content).hasSize(10);
    }

    @Test
    @Disabled("DEF-09 BillRepository.findAll(Specification, Pageable) 以 @EntityGraph 抓取 items 集合，"
        + "Hibernate 改在記憶體分頁（HHH90003004），每次列表都讀出全部繳費單；17,190 張時單次查詢中位數 518 ms")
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
