package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

/**
 * T-10：NFR-13 全部 Liquibase changelog 都能在空資料庫跑完；並先確認測試環境本身安全（profile、資料庫位置）。
 */
class LiquibaseMigrationIT extends AbstractIntegrationIT {
    @Autowired Environment environment;

    @Test
    void environment_is_local_default_profile_and_testcontainers_database() {
        // 不得載入 dev／prod profile（其資料庫不在本機）
        assertThat(environment.getActiveProfiles()).doesNotContain("dev", "prod");
        // 實際連線（不是設定檔字串）必須是 Testcontainers 啟動的本機容器：@ServiceConnection 以 ConnectionDetails 覆蓋，
        // application.yaml 的 spring.datasource.url 字串雖仍是 localhost:5432，但不會被使用
        String actualUrl = jdbc.execute((java.sql.Connection connection) -> connection.getMetaData().getURL());
        assertThat(actualUrl).startsWith("jdbc:postgresql://localhost:" + POSTGRES.getMappedPort(5432) + "/app");
        assertThat(actualUrl).doesNotContain(":5432/");
        assertThat(environment.getProperty("spring.mail.host")).isIn("localhost", "127.0.0.1");
        // 空資料庫：第一個 changeSet 是由本次啟動套用（若連到既有資料庫，執行時間會早於容器啟動）
        Integer appliedToday = jdbc.queryForObject(
            "select count(*) from databasechangelog where dateexecuted >= now() - interval '1 hour'", Integer.class);
        Integer total = jdbc.queryForObject("select count(*) from databasechangelog", Integer.class);
        assertThat(appliedToday).isEqualTo(total);
    }

    @Test
    void NFR13_every_changelog_in_master_is_applied_on_empty_database() throws Exception {
        PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
        Resource[] changelogs = resolver.getResources("classpath:/db/changelogs/*.xml");
        assertThat(changelogs).as("changelog 檔案數").hasSize(79);

        Pattern changeSet = Pattern.compile("<changeSet\\s[^>]*\\bid=\"([^\"]+)\"");
        int expectedChangeSets = 0;
        for (Resource resource : changelogs) {
            String xml = new String(resource.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            Matcher matcher = changeSet.matcher(xml);
            while (matcher.find()) {
                expectedChangeSets++;
            }
        }

        Integer applied = jdbc.queryForObject("select count(*) from databasechangelog", Integer.class);
        Integer appliedFiles = jdbc.queryForObject(
            "select count(distinct regexp_replace(filename, '^.*/', '')) from databasechangelog", Integer.class);
        assertThat(applied).as("已套用的 changeSet 數").isEqualTo(expectedChangeSets);
        assertThat(appliedFiles).as("已套用的 changelog 檔案數").isEqualTo(79);
        Integer failed = jdbc.queryForObject(
            "select count(*) from databasechangelog where exectype not in ('EXECUTED', 'MARK_RAN')", Integer.class);
        assertThat(failed).isZero();
    }

    @Test
    void NFR13_core_tables_exist_after_migration() {
        for (String table : Arrays.asList("student", "bill", "bill_item", "course", "course_attend",
            "student_course_balance", "student_class_balance_ledger", "semester_transfer_history",
            "operation_log", "bill_department_notification", "user", "dept_closure")) {
            Integer exists = jdbc.queryForObject(
                "select count(*) from information_schema.tables where table_schema = 'public' and table_name = ?",
                Integer.class, table);
            assertThat(exists).as(table).isEqualTo(1);
        }
    }
}
