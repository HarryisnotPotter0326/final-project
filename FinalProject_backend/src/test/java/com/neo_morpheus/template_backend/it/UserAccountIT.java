package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;

/**
 * UC-07 管理助理帳號：例外 4b「帳號重複」。
 * 手動測試個案 M-08 發現畫面直接顯示原始 SQL 錯誤，依回歸原則（先寫重現測試再修）建立本測試。
 */
class UserAccountIT extends AbstractIntegrationIT {

    private TestData data;
    private ApiClient admin;

    @BeforeEach
    void setup() {
        admin = api(adminToken());
        data = new TestData(admin, jdbc);
    }

    @Test
    @Disabled("DEF-08 帳號重複時，唯一鍵錯誤在交易提交時才拋出，繞過 UserService 的包裝，"
        + "訊息不是 B 文件 UC-07 4b 的「使用者建立失敗：資料完整性衝突。」，而是 INSERT 語句、欄位清單與約束名稱原文")
    void DEF08_UC07_duplicate_account_returns_specified_message_without_sql_details() {
        // Given 已存在一個助理帳號
        var existing = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));

        // When 總部再以相同帳號新增助理
        var duplicate = admin.post("/api/users", """
            {"name":"%s","account":"%s","password":"%s","roleId":"%s","deptIds":["%s"]}
            """.formatted(unique("測試-重複助理"), existing.account(), randomSecret(18), existing.roleId(), HQ_DEPT_ID));

        // Then 依 B 文件 UC-07 例外 4b：500「使用者建立失敗：資料完整性衝突。」，訊息不含 SQL 細節
        String message = duplicate.json("$.message");
        assertThat(duplicate.status()).as(duplicate.toString()).isEqualTo(500);
        assertThat(message).isEqualTo("使用者建立失敗：資料完整性衝突。");
        assertThat(message).doesNotContainIgnoringCase("insert into").doesNotContainIgnoringCase("constraint");
    }

    @Test
    void UC07_duplicate_account_is_not_created_twice() {
        // Given 已存在一個助理帳號
        var existing = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));

        // When 以相同帳號再新增一次
        var duplicate = admin.post("/api/users", """
            {"name":"%s","account":"%s","password":"%s","roleId":"%s","deptIds":["%s"]}
            """.formatted(unique("測試-重複助理"), existing.account(), randomSecret(18), existing.roleId(), HQ_DEPT_ID));

        // Then 不會建立第二個同帳號的使用者
        assertThat(duplicate.status()).as(duplicate.toString()).isNotEqualTo(200);
        Integer count = jdbc.queryForObject(
            "select count(*) from \"user\" where account = ? and is_deleted = false", Integer.class, existing.account());
        assertThat(count).isEqualTo(1);
    }
}
