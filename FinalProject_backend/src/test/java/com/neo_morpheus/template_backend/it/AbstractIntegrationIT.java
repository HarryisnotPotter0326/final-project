package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.utils.JwtUtils;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * 第 2 階段整合測試（T-10～T-14）共用基底：真 PostgreSQL 16、Redis 7、Mailpit（Testcontainers）。
 *
 * <ul>
 *   <li>容器一律以 {@code xp-test-it-} 為名稱前綴，使用隨機對外連接埠，不占用 5432／6379／1025。</li>
 *   <li>不載入 .env（.env 只在 main() 讀取），JWT 密鑰每次執行隨機產生；郵件只寄到 Mailpit。</li>
 *   <li>關閉兩個排程（cron 設為 "-"），排程行為改由 T-13 直接呼叫排程方法驗證，避免背景觸發干擾其他測試。</li>
 *   <li>需要登入身分時，用 Liquibase 種子管理員的 ID 在程序內簽發 Token，不使用其帳號密碼。</li>
 * </ul>
 */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
        "app.semester-transfer.schedule-cron=-",
        "app.bill-auto-add.schedule-cron=-",
        "app.auth.captcha-enabled=false",
        "spring.mail.username=test",
        "spring.mail.password=test",
        "spring.mail.properties.mail.smtp.auth=false",
        "spring.mail.properties.mail.smtp.starttls.enable=false",
        "app.mail.from=noreply@example.test",
        "app.mail.support=support@example.test",
        "management.server.port=0",
    })
public abstract class AbstractIntegrationIT {
    /** Liquibase 種子管理員（20260204-2350-03-seed-admin.xml）的使用者 ID；只用來簽發 Token，不需要密碼。 */
    protected static final UUID SEED_ADMIN_ID = UUID.fromString("a295b438-165a-4723-bf8d-41bc78cca31a");
    /** Liquibase 種子總部分部 ID。 */
    protected static final UUID HQ_DEPT_ID = UUID.fromString("fd06e7b1-cdd9-41b7-98de-3fbab7bee6ac");

    private static final String RUN_ID = UUID.randomUUID().toString().substring(0, 8);
    /** 本次執行隨機產生的 JWT 測試密鑰（不是正式密鑰）；BR-12 需要用它簽出「已過期」的 Token。 */
    protected static final String JWT_SECRET = randomSecret(48);

    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine")
        .withDatabaseName("app")
        .withUsername("xp_test")
        .withPassword(randomSecret(24))
        .withCreateContainerCmdModifier(cmd -> cmd.withName("xp-test-it-postgres-" + RUN_ID));

    @ServiceConnection(name = "redis")
    static final GenericContainer<?> REDIS = new GenericContainer<>("redis:7-alpine")
        .withExposedPorts(6379)
        .withCreateContainerCmdModifier(cmd -> cmd.withName("xp-test-it-redis-" + RUN_ID));

    protected static final GenericContainer<?> MAILPIT = new GenericContainer<>("axllent/mailpit:latest")
        .withExposedPorts(1025, 8025)
        .withCreateContainerCmdModifier(cmd -> cmd.withName("xp-test-it-mailpit-" + RUN_ID));

    static {
        // 依序在同一執行緒啟動：容器設定的 lambda 屬於本類別，若交給其他執行緒（deepStart）會卡在類別初始化鎖
        POSTGRES.start();
        REDIS.start();
        MAILPIT.start();
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        // 雙重保險：設定檔字串也改指向容器，避免任何元件讀到 application.yaml 的 localhost:5432／6379（本機已有別人的容器）
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.data.redis.host", REDIS::getHost);
        registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
        registry.add("spring.mail.host", MAILPIT::getHost);
        registry.add("spring.mail.port", () -> MAILPIT.getMappedPort(1025));
        registry.add("app.jwt.secret", () -> JWT_SECRET);
    }

    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected JwtUtils jwtUtils;
    @LocalServerPort protected int port;

    @AfterEach
    void clearThreadContext() {
        SecurityContextHolder.clearContext();
        DeptScopeContext.clear();
    }

    /** 以種子管理員身分（總部）簽發 access token。 */
    protected String adminToken() {
        return jwtUtils.generateAccessToken(SEED_ADMIN_ID);
    }

    protected ApiClient api(String token) {
        return new ApiClient("http://localhost:" + port, token);
    }

    /** 直接呼叫 Service 時模擬「總部管理員、範圍＝指定分部」，讓稽核欄位 created_by 有值。 */
    protected <T> T asAdminInScope(List<UUID> deptIds, Supplier<T> action) {
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken(SEED_ADMIN_ID.toString(), null, List.of()));
        DeptScopeContext.setDeptIds(new java.util.LinkedHashSet<>(deptIds));
        try {
            return action.get();
        } finally {
            DeptScopeContext.clear();
            SecurityContextHolder.clearContext();
        }
    }

    protected void asAdminInScope(List<UUID> deptIds, Runnable action) {
        asAdminInScope(deptIds, () -> {
            action.run();
            return null;
        });
    }

    protected UUID seededId(String sql) {
        List<UUID> ids = jdbc.queryForList(sql, UUID.class);
        assertThat(ids).as(sql).isNotEmpty();
        return ids.get(0);
    }

    protected static String unique(String prefix) {
        return prefix + "-" + UUID.randomUUID().toString().substring(0, 8);
    }

    protected static String randomSecret(int bytes) {
        byte[] buffer = new byte[bytes];
        new SecureRandom().nextBytes(buffer);
        return Base64.getEncoder().encodeToString(buffer);
    }
}
