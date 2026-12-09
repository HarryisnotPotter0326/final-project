package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * UC-18 分部待辦統計（DEF-10）：「堂課等待點名」與「個繳費單過期尚未繳」由統計 API 提供，
 * 數字只計算該分部之資料。
 */
class StatisticIT extends AbstractIntegrationIT {

    private TestData data;
    private ApiClient admin;

    @BeforeEach
    void setup() {
        admin = api(adminToken());
        data = new TestData(admin, jdbc);
    }

    @Test
    void DEF10_UC18_branch_todo_counts_come_from_statistic_api() {
        // Given 一個分部、一位已繳 3 堂的學生，與另一個分部（不應被計入）
        UUID dept = data.createBranchDept();
        UUID otherDept = data.createBranchDept();
        UUID student = data.createStudent(dept);
        UUID teacher = data.createTeacher();
        var paid = data.confirmPayment(data.createBill(student, 3));
        assertThat(paid.status()).as(paid.toString()).isEqualTo(200);
        String token = data.login("http://localhost:" + port, data.createAccount(dept, List.of("STATISTIC:READ")))
            .json("$.data.accessToken");
        ApiClient branch = api(token);

        assertThat(pendingAttendance(branch)).isZero();
        assertThat(overdueUnpaid(branch)).isZero();

        // When 昨天已上完一堂課但尚未點名；另有一張繳費期限已過之未繳費繳費單
        var course = admin.post("/api/course", """
            {"type":"others","subjectId":"%s","teachingMethodId":"%s","date":"%s","startTime":"17:00",
             "endTime":"18:00","comment":"測試-待點名","teacherId":"%s","studentIdList":["%s"]}
            """.formatted(data.subjectId, data.teachingMethodId, LocalDate.now().minusDays(1), teacher, student));
        assertThat(course.status()).as(course.toString()).isEqualTo(200);
        UUID overdueBill = data.createBill(student, 1);
        jdbc.update("update bill set payment_deadline = now() - interval '1 day' where id = ?", overdueBill);
        UUID otherOverdue = data.createBill(data.createStudent(otherDept), 1);
        jdbc.update("update bill set payment_deadline = now() - interval '1 day' where id = ?", otherOverdue);

        // Then 分部首頁之待辦統計各為 1（另一分部之繳費單不計入）
        assertThat(pendingAttendance(branch)).isEqualTo(1);
        assertThat(overdueUnpaid(branch)).isEqualTo(1);

        // When 點名（時數 1 小時）並確認收款
        UUID courseId = data.ids(
            "select course_id from course_attend where person_id = ? and is_deleted = false", student).get(0);
        var attend = admin.put("/api/course/attendance", """
            {"courseId":"%s","updates":[{"type":"Student","personId":"%s","status":"出席","hours":1}]}
            """.formatted(courseId, student));
        assertThat(attend.status()).as(attend.toString()).isEqualTo(200);
        assertThat(data.confirmPayment(overdueBill).status()).isEqualTo(200);

        // Then 兩項皆回到 0
        assertThat(pendingAttendance(branch)).isZero();
        assertThat(overdueUnpaid(branch)).isZero();
    }

    private long pendingAttendance(ApiClient client) {
        return statistic(client).<Number>json("$.data.summary.pendingAttendanceCount").longValue();
    }

    private long overdueUnpaid(ApiClient client) {
        return statistic(client).<Number>json("$.data.summary.overdueUnpaidBillCount").longValue();
    }

    private ApiClient.Response statistic(ApiClient client) {
        var res = client.get("/api/statistic");
        assertThat(res.status()).as(res.toString()).isEqualTo(200);
        return res;
    }
}
