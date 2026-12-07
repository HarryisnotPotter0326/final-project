package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeUpdateModal;
import com.neo_morpheus.template_backend.app.Grade.GradeService;
import com.neo_morpheus.template_backend.app.Subject.SubjectService;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;

/**
 * T-10：NFR-03 年級、科目等查詢第二次命中 Redis 快取；修改資料後快取被清除。
 *
 * <p>證明方式：第一次查詢後，直接用 SQL（繞過 Service）改名；第二次查詢仍回舊名稱 → 來自 Redis。
 * 再透過 Service 修改（會清快取）→ 快取鍵消失、下一次查詢回新名稱。
 *
 * <p>觀察：快取寫入／清除在方法回傳後才反映到 Redis（毫秒級），因此等待快取鍵出現／消失時用「有上限的輪詢」
 * （最多 2 秒），不用固定 sleep。這個短暫視窗記在「規則疑義」。
 */
class MasterDataCacheIT extends AbstractIntegrationIT {
    private static final Duration LIMIT = Duration.ofSeconds(2);

    @Autowired GradeService gradeService;
    @Autowired SubjectService subjectService;
    @Autowired StringRedisTemplate redis;

    @Test
    void NFR03_grade_selections_second_call_hits_redis_and_update_evicts() {
        redis.delete(redis.keys("*master:grade:*"));
        Map<String, Object> grade = jdbc.queryForMap(
            "select id, name, comment, \"order\" from grade where is_deleted = false order by \"order\" limit 1");
        UUID id = (UUID) grade.get("id");
        String originalName = (String) grade.get("name");

        List<SelectionView> first = gradeService.listSelections();
        assertThat(nameOf(first, id)).isEqualTo(originalName);
        assertThat(waitUntil(() -> !redis.keys("*master:grade:selections*").isEmpty())).as("寫入 Redis").isTrue();

        jdbc.update("update grade set name = ? where id = ?", "測試-繞過快取", id);
        try {
            List<SelectionView> second = gradeService.listSelections();
            assertThat(nameOf(second, id)).as("第二次查詢命中快取，仍是舊名稱").isEqualTo(originalName);

            asAdminInScope(List.of(HQ_DEPT_ID), () -> gradeService.update(id, new GradeUpdateModal(
                "測試-新名稱", (String) grade.get("comment"), (Integer) grade.get("order"))));

            assertThat(waitUntil(() -> redis.keys("*master:grade:selections*").isEmpty()))
                .as("修改後快取鍵被清除").isTrue();
            List<SelectionView> third = gradeService.listSelections();
            assertThat(nameOf(third, id)).as("清除後重新讀取資料庫").isEqualTo("測試-新名稱");
        } finally {
            asAdminInScope(List.of(HQ_DEPT_ID), () -> gradeService.update(id, new GradeUpdateModal(
                originalName, (String) grade.get("comment"), (Integer) grade.get("order"))));
        }
    }

    @Test
    void NFR03_subject_selections_are_cached_in_redis() {
        redis.delete(redis.keys("*master:subject:*"));

        subjectService.listSelections();

        assertThat(waitUntil(() -> !redis.keys("*master:subject:selections*").isEmpty())).isTrue();
    }

    /** 有上限的輪詢：條件成立就立即返回；超過 2 秒仍不成立則回傳 false。 */
    private static boolean waitUntil(BooleanSupplier condition) {
        long deadline = System.nanoTime() + LIMIT.toNanos();
        while (System.nanoTime() < deadline) {
            if (condition.getAsBoolean()) {
                return true;
            }
            Thread.onSpinWait();
        }
        return condition.getAsBoolean();
    }

    private static String nameOf(List<SelectionView> selections, UUID id) {
        return selections.stream().filter(s -> id.equals(s.key())).map(SelectionView::value).findFirst().orElse(null);
    }
}
