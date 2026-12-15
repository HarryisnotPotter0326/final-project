package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * UC-07 管理助理帳號：例外 4b「帳號重複」。
 * 手動測試個案 M-08 發現畫面直接顯示原始 SQL 錯誤，依回歸原則（先寫重現測試再修）建立本測試。
 * 另含：查看帳號不回傳密碼雜湊、修改時密碼留空不變更，以及種子角色「分部行政人員」（Q-25）。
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
    void Q23_UC07_duplicate_account_returns_409_without_sql_details() {
        // Given 已存在一個助理帳號
        var existing = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));

        // When 總部再以相同帳號新增助理
        var duplicate = admin.post("/api/users", """
            {"name":"%s","account":"%s","password":"%s","roleId":"%s","deptIds":["%s"]}
            """.formatted(unique("測試-重複助理"), existing.account(), randomSecret(18), existing.roleId(), HQ_DEPT_ID));

        // Then 依 B 文件 UC-07 例外 4b：409「帳號已存在。」，訊息不含 SQL 細節
        String message = duplicate.json("$.message");
        assertThat(duplicate.status()).as(duplicate.toString()).isEqualTo(409);
        assertThat(message).isEqualTo("帳號已存在。");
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

    @Test
    void UC07_user_detail_does_not_return_password_hash() {
        var account = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));

        var detail = admin.get("/api/users/" + account.userId());

        assertThat(detail.status()).as(detail.toString()).isEqualTo(200);
        assertThat(detail.body()).doesNotContainIgnoringCase("password").doesNotContain("$2a$").doesNotContain("$2y$");
    }

    @Test
    void UC07_update_with_blank_password_keeps_it_and_new_password_replaces_it() {
        UUID dept = data.createBranchDept();
        var account = data.createAccount(dept, List.of("STUDENT:READ"));
        String base = "http://localhost:" + port;
        String body = """
            {"name":"%s","status":"active","roleId":"%s","deptIds":["%s"]%s}
            """;

        // When 修改助理資料但未輸入密碼
        var keep = admin.put("/api/users/" + account.userId(),
            body.formatted(unique("測試-助理改名"), account.roleId(), dept, ""));

        // Then 原密碼仍可登入
        assertThat(keep.status()).as(keep.toString()).isEqualTo(200);
        assertThat(data.login(base, account).status()).isEqualTo(200);

        // When 輸入新密碼
        String newPassword = randomSecret(18);
        var change = admin.put("/api/users/" + account.userId(),
            body.formatted(unique("測試-助理改名"), account.roleId(), dept, ",\"password\":\"" + newPassword + "\""));

        // Then 只有新密碼可登入
        assertThat(change.status()).isEqualTo(200);
        assertThat(data.login(base, account).status()).isEqualTo(401);
        var renewed = new TestData.Account(account.userId(), account.account(), newPassword, account.roleId());
        assertThat(data.login(base, renewed).status()).isEqualTo(200);
    }

    @Test
    void Q25_seeded_branch_staff_role_opens_branch_pages_and_blocks_headquarters_functions() {
        // Given 總部以種子角色「分部行政人員」建立分部帳號
        UUID dept = data.createBranchDept();
        String account = unique("e2e-branch-staff").toLowerCase();
        String password = randomSecret(18);
        var created = admin.post("/api/users", """
            {"name":"%s","account":"%s","password":"%s","roleId":"%s","deptIds":["%s"]}
            """.formatted(unique("測試-分部行政"), account, password, BRANCH_STAFF_ROLE_ID, dept));
        assertThat(created.status()).as(created.toString().replace(password, "***")).isEqualTo(200);
        ApiClient branch = api(data.login("http://localhost:" + port,
            new TestData.Account(UUID.fromString(created.id()), account, password, BRANCH_STAFF_ROLE_ID))
            .json("$.data.accessToken"));

        // Then 前端路由規則開放分部業務頁面、關閉總部專屬頁面
        var access = branch.get("/api/frontend-route-access");
        assertThat(access.status()).as(access.toString()).isEqualTo(200);
        assertThat(access.<String>json("$.data.ruleId")).isNotBlank();
        for (String menu : List.of("students", "teachers", "schools", "subjects", "grades",
                "courseTemplates", "courses", "paymentDashboard")) {
            assertThat(access.<Boolean>json("$.data.config.menus." + menu)).as(menu).isTrue();
        }
        for (String menu : List.of("assistants", "departments", "tuitionDrafts", "raiseRules", "semesterTransfer")) {
            assertThat(access.<Boolean>json("$.data.config.menus." + menu)).as(menu).isFalse();
        }

        // And 分部業務 API 可用，總部專屬 API 被拒絕
        assertThat(branch.get("/api/students?page=0&size=10").status()).isEqualTo(200);
        assertThat(branch.get("/api/bills?page=0&size=10").status()).isEqualTo(200);
        assertThat(branch.get("/api/users?page=0&size=10").status()).isEqualTo(403);
        assertThat(branch.delete("/api/depts/" + dept).status()).isEqualTo(403);
        // 分部不能列出或讀取分部清單（BR-12：只能存取可管理分部範圍內之資料；分部頁面不需要分部清單）
        assertThat(branch.get("/api/depts?page=0&size=10").status()).isEqualTo(403);
        assertThat(branch.get("/api/depts/selections").status()).isEqualTo(403);
        assertThat(branch.get("/api/semester-transfer").status()).isEqualTo(403);
    }

    private static final UUID BRANCH_STAFF_ROLE_ID = UUID.fromString("62c4a684-ff09-467e-b2c4-172bf845a493");
}
