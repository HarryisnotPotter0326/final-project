package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * 整合測試的假資料建立器：一律透過 HTTP API（以總部管理員 Token）建立，名稱加前綴「測試-」。
 * 主檔（年級、學校、學費版本、授課方式、科目、老師級數、每週堂數）取 Liquibase 種子資料。
 */
public final class TestData {
    private final ApiClient admin;
    private final JdbcTemplate jdbc;

    public final UUID gradeId;
    public final UUID nextGradeId;
    public final UUID schoolId;
    public final UUID versionId;
    public final UUID teachingMethodId;
    public final UUID teacherLevelId;
    public final UUID weeklyOnceId;
    public final UUID subjectId;

    public TestData(ApiClient admin, JdbcTemplate jdbc) {
        this.admin = admin;
        this.jdbc = jdbc;
        // 有學費設定（版本×年級×授課方式×老師級數）的一組種子主檔
        var row = jdbc.queryForMap("""
            select tf.version_id, tf.grade_id, tf.teaching_method_id, tf.teacher_level_id
            from tuition_fee tf
            join grade g on g.id = tf.grade_id and g.is_deleted = false
            where tf.is_deleted = false and g."order" is not null
              and exists (select 1 from grade n where n."order" = g."order" + 1 and n.is_deleted = false)
            order by g."order" limit 1
            """);
        this.versionId = (UUID) row.get("version_id");
        this.gradeId = (UUID) row.get("grade_id");
        this.teachingMethodId = (UUID) row.get("teaching_method_id");
        this.teacherLevelId = (UUID) row.get("teacher_level_id");
        this.nextGradeId = jdbc.queryForObject("""
            select n.id from grade g join grade n on n."order" = g."order" + 1 and n.is_deleted = false
            where g.id = ? limit 1
            """, UUID.class, gradeId);
        this.schoolId = jdbc.queryForObject(
            "select id from school where is_deleted = false order by created_at limit 1", UUID.class);
        this.weeklyOnceId = jdbc.queryForObject(
            "select id from numbers_of_week where is_deleted = false and value = '1' limit 1", UUID.class);
        this.subjectId = jdbc.queryForObject(
            "select id from subject where is_deleted = false order by created_at limit 1", UUID.class);
    }

    public UUID createBranchDept() {
        var res = admin.post("/api/depts", """
            {"parentId":"%s","name":"%s","status":"active","comment":"整合測試建立"}
            """.formatted(AbstractIntegrationIT.HQ_DEPT_ID, AbstractIntegrationIT.unique("測試-分部")));
        assertThat(res.status()).as(res.toString()).isEqualTo(200);
        return UUID.fromString(res.id());
    }

    public UUID createStudent(UUID deptId) {
        var res = admin.post("/api/students", """
            {"name":"%s","birthDate":"2013-04-01","schoolId":"%s","gradeId":"%s","deptId":"%s",
             "continuing":true,"tuitionFeeVersionId":"%s","phoneNumber":"0912345678",
             "contactPersonInfos":[{"name":"測試家長","relationship":"母","phoneNumber":"0912000000"}]}
            """.formatted(AbstractIntegrationIT.unique("測試-學生"), schoolId, gradeId, deptId, versionId));
        assertThat(res.status()).as(res.toString()).isEqualTo(200);
        return UUID.fromString(res.id());
    }

    public UUID createTeacher() {
        // 老師身分證字號需唯一：以隨機數產生格式正確的測試號碼
        UUID existing = jdbc.query("select id from teacher where is_deleted = false limit 1",
            rs -> rs.next() ? rs.getObject(1, UUID.class) : null);
        assertThat(existing).as("需要種子老師").isNotNull();
        return existing;
    }

    /** 開立單一品項的繳費單（未繳費），回傳 bill id。 */
    public UUID createBill(UUID studentId, int classes) {
        var res = admin.post("/api/bills", """
            {"studentId":"%s","proxyPayment":0,"depositPaid":0,"addtionalTakeOff":0,"comment":"測試-開單",
             "billItems":[{"subjectId":"%s","teachingMethodId":"%s","numbersOfWeekId":"%s",
               "teacherLevel":{"%s":1},"numberOfClassesId":%d,"tuitionFee":1000,"supplementFee":200}]}
            """.formatted(studentId, subjectId, teachingMethodId, weeklyOnceId, teacherLevelId, classes));
        assertThat(res.status()).as(res.toString()).isEqualTo(200);
        return UUID.fromString(res.id());
    }

    /** 建立好的分部帳號：密碼為隨機值，只存在記憶體。 */
    public record Account(UUID userId, String account, String password, UUID roleId) {}

    /**
     * 以總部管理員身分建立「群組 → 角色（含指定權限）→ 使用者（指派到分部）」，如同 UC-07 管理助理帳號。
     */
    public Account createAccount(UUID deptId, java.util.Collection<String> permissionCodes) {
        var permissions = admin.get("/api/permissions?page=0&size=1000");
        assertThat(permissions.status()).as(permissions.toString()).isEqualTo(200);
        List<String> codes = permissions.json("$.data.content[*].code");
        List<String> ids = permissions.json("$.data.content[*].id");
        List<String> selected = new java.util.ArrayList<>();
        for (int i = 0; i < codes.size(); i++) {
            if (permissionCodes.contains(codes.get(i))) {
                selected.add("\"" + ids.get(i) + "\"");
            }
        }
        assertThat(selected).as("權限碼都要存在").hasSize(permissionCodes.size());

        var group = admin.post("/api/groups", """
            {"name":"%s","status":"active","comment":"整合測試建立"}
            """.formatted(AbstractIntegrationIT.unique("測試-群組")));
        assertThat(group.status()).as(group.toString()).isEqualTo(200);
        var role = admin.post("/api/roles", """
            {"groupId":"%s","name":"%s","status":"active","comment":"整合測試建立"}
            """.formatted(group.id(), AbstractIntegrationIT.unique("測試-角色")));
        assertThat(role.status()).as(role.toString()).isEqualTo(200);
        var grant = admin.post("/api/roles/" + role.id() + "/permissions",
            "{\"permissionIds\":[" + String.join(",", selected) + "]}");
        assertThat(grant.status()).as(grant.toString()).isEqualTo(200);

        String account = AbstractIntegrationIT.unique("e2e-branch").toLowerCase();
        String password = AbstractIntegrationIT.randomSecret(18);
        var user = admin.post("/api/users", """
            {"name":"%s","account":"%s","password":"%s","roleId":"%s","deptIds":["%s"]}
            """.formatted(AbstractIntegrationIT.unique("測試-助理"), account, password, role.id(), deptId));
        assertThat(user.status()).as(user.toString().replace(password, "***")).isEqualTo(200);
        return new Account(UUID.fromString(user.id()), account, password, UUID.fromString(role.id()));
    }

    public ApiClient.Response login(String baseUrl, Account account) {
        return new ApiClient(baseUrl, null).post("/api/auth/login", """
            {"account":"%s","password":"%s"}
            """.formatted(account.account(), account.password()));
    }

    public ApiClient.Response confirmPayment(UUID billId) {
        return admin.put("/api/bills/" + billId, "{\"status\":\"已繳費\"}");
    }

    public List<UUID> ids(String sql, Object... args) {
        return jdbc.queryForList(sql, UUID.class, args);
    }
}
