package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.RepeatedTest;

/**
 * T-12 併發測試：NFR-05 悲觀鎖。同一位學生只剩 1 堂可排，兩個執行緒同時排課，只能成功 1 個，可排時數不會變負。
 * 重複 5 次以降低「剛好沒有重疊」的機率。
 */
class SchedulingConcurrencyIT extends AbstractIntegrationIT {

    @RepeatedTest(5)
    void NFR05_two_concurrent_schedulings_for_last_class_only_one_succeeds() throws Exception {
        ApiClient admin = api(adminToken());
        TestData data = new TestData(admin, jdbc);
        UUID student = data.createStudent(data.createBranchDept());
        UUID teacher = data.createTeacher();
        UUID bill = data.createBill(student, 1);           // 已購 1 堂 = 1.5 小時
        assertThat(data.confirmPayment(bill).status()).isEqualTo(200);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<ApiClient.Response>> futures = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            LocalDate date = LocalDate.now().plusDays(7 + i);
            futures.add(pool.submit(() -> {
                start.await();
                return admin.post("/api/course", """
                    {"type":"others","subjectId":"%s","teachingMethodId":"%s","date":"%s","startTime":"17:00",
                     "endTime":"18:30","comment":"測試-併發","teacherId":"%s","studentIdList":["%s"]}
                    """.formatted(data.subjectId, data.teachingMethodId, date, teacher, student));
            }));
        }
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<ApiClient.Response> future : futures) {
            statuses.add(future.get().status());
        }
        pool.shutdown();

        assertThat(statuses).containsExactlyInAnyOrder(200, 400);
        Integer reservations = jdbc.queryForObject("""
            select count(*) from course_attend ca join course c on c.id = ca.course_id
            where ca.person_id = ? and ca.role = 'Student' and c.is_deleted = false and ca.is_deleted = false
            """, Integer.class, student);
        assertThat(reservations).isEqualTo(1);
        // 可排時數 = 已購 1.5 − 已消耗 0 − 已預約 1.5 = 0，不會變負
        BigDecimal purchased = jdbc.queryForObject(
            "select purchased_hours from student_course_balance where student_id = ?", BigDecimal.class, student);
        assertThat(purchased.subtract(new BigDecimal("1.5").multiply(BigDecimal.valueOf(reservations))))
            .isGreaterThanOrEqualTo(BigDecimal.ZERO);
    }
}
