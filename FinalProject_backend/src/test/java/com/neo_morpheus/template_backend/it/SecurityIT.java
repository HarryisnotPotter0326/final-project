package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * T-16 安全測試中可在真應用程式（Testcontainers）自動化的部分：
 * BR-12 存取控制（Token 竄改／過期、分部範圍、權限矩陣）、BR-13 Refresh Token 輪替與 Cookie 屬性、
 * BR-14 operation_log 遮蔽、BR-11 變更密碼長度（經郵件驗證碼的完整流程）。
 * 帳號由總部管理員透過 API 建立，密碼為隨機值，只存在記憶體。
 */
class SecurityIT extends AbstractIntegrationIT {
    @Autowired RequestMappingHandlerMapping handlerMapping;

    private TestData data;
    private ApiClient admin;
    private String baseUrl;

    @BeforeEach
    void setup() {
        admin = api(adminToken());
        data = new TestData(admin, jdbc);
        baseUrl = "http://localhost:" + port;
    }

    // ------------------------------------------------------------------ BR-13

    @Test
    void BR13_refresh_cookie_is_httponly_samesite_strict_and_rotation_invalidates_old_token() {
        var account = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));
        var login = data.login(baseUrl, account);
        assertThat(login.status()).isEqualTo(200);
        String cookie = refreshCookie(login);
        assertThat(cookie).contains("HttpOnly").containsIgnoringCase("SameSite=Strict").contains("Path=/");
        String oldToken = cookieValue(cookie);
        // 正常情境：刷新發生在簽發之後的下一秒以後（同一秒內刷新見 DEF-05）
        waitForNextSecond();

        var refreshed = refresh(oldToken);
        assertThat(refreshed.status()).as(refreshed.toString()).isEqualTo(200);
        String newToken = cookieValue(refreshCookie(refreshed));
        assertThat(newToken).isNotEqualTo(oldToken);
        assertThat(refreshed.<String>json("$.data.accessToken")).isNotBlank();

        // 舊的 Refresh Token 失效；新的可以再用一次
        assertThat(refresh(oldToken).status()).isEqualTo(401);
        assertThat(refresh(newToken).status()).isEqualTo(200);
    }

    @Test
    @Disabled("DEF-05 Refresh Token 沒有唯一識別（jti），同一使用者在同一秒內簽發的 Token 完全相同；"
        + "簽發後同一秒內刷新時「新」Token 等於舊 Token，舊 Token 仍然有效，違反 BR-13 每次刷新都輪替")
    void BR13_DEF05_refresh_within_same_second_still_rotates_token() {
        var account = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));
        waitForNextSecond();
        String oldToken = cookieValue(refreshCookie(data.login(baseUrl, account)));

        var refreshed = refresh(oldToken);

        assertThat(cookieValue(refreshCookie(refreshed))).isNotEqualTo(oldToken);
        assertThat(refresh(oldToken).status()).isEqualTo(401);
    }

    @Test
    void BR13_logout_invalidates_refresh_token() {
        var account = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));
        String token = cookieValue(refreshCookie(data.login(baseUrl, account)));

        var logout = new ApiClient(baseUrl, null).send("POST", "/api/auth/logout", null,
            Map.of("Cookie", "refresh_token=" + token));
        assertThat(logout.status()).isEqualTo(200);

        assertThat(refresh(token).status()).isEqualTo(401);
    }

    // ------------------------------------------------------------------ BR-12

    @Test
    void BR12_missing_tampered_or_expired_token_returns_401() {
        var account = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));
        String valid = data.login(baseUrl, account).json("$.data.accessToken");
        assertThat(api(valid).get("/api/students").status()).isEqualTo(200);

        // 沒帶 Token
        assertThat(api(null).get("/api/students").status()).isEqualTo(401);
        // 竄改簽章：改簽章的第一個字元。不能改最後一個字元：HS512 簽章 64 bytes 編成 86 個 base64url 字元，
        // 最後一個字元只有 2 個有效位元，例如 'B' 改成 'A' 只動到填充位元，解碼後簽章不變（會被當成有效 Token）
        int signatureStart = valid.lastIndexOf('.') + 1;
        char first = valid.charAt(signatureStart);
        String tampered = valid.substring(0, signatureStart) + (first == 'A' ? 'B' : 'A') + valid.substring(signatureStart + 1);
        assertThat(tampered).isNotEqualTo(valid);
        var tamperedResponse = api(tampered).get("/api/students");
        assertThat(tamperedResponse.status()).isEqualTo(401);
        assertThat(tamperedResponse.<Integer>json("$.code")).isEqualTo(401001);
        // 以相同密鑰簽出、但 1 分鐘前就過期的 Token
        String expired = Jwts.builder()
            .subject(account.userId().toString())
            .claim("role", account.roleId().toString())
            .issuedAt(Date.from(Instant.now().minus(Duration.ofMinutes(20))))
            .expiration(Date.from(Instant.now().minus(Duration.ofMinutes(1))))
            .signWith(Keys.hmacShaKeyFor(JWT_SECRET.getBytes(StandardCharsets.UTF_8)))
            .compact();
        assertThat(api(expired).get("/api/students").status()).isEqualTo(401);
    }

    @Test
    @Disabled("DEF-03 JwtUtils.createToken 把已含現在時間的到期時刻再加一次現在時間（now + (now + ttl)），"
        + "Access Token 的 exp 約為西元 2080 年後，15 分鐘到期設定無效；Refresh Token 的 Redis TTL 與 Cookie Max-Age 也因此長達數十年")
    void BR12_DEF03_access_token_expires_15_minutes_after_issue() {
        Instant before = Instant.now();
        String token = adminToken();

        Date exp = Jwts.parser().verifyWith(Keys.hmacShaKeyFor(JWT_SECRET.getBytes(StandardCharsets.UTF_8))).build()
            .parseSignedClaims(token).getPayload().getExpiration();

        // app.jwt.access-expiration-ms = 900000（15 分鐘）
        assertThat(Duration.between(before, exp.toInstant())).isBetween(Duration.ofMinutes(14), Duration.ofMinutes(16));
    }

    @Test
    void BR12_branch_account_cannot_read_student_of_another_branch() {
        UUID deptA = data.createBranchDept();
        UUID deptB = data.createBranchDept();
        UUID studentA = data.createStudent(deptA);
        UUID studentB = data.createStudent(deptB);
        var accountA = data.createAccount(deptA, List.of("STUDENT:READ", "BILL:READ"));
        ApiClient branchA = api(data.login(baseUrl, accountA).json("$.data.accessToken"));

        assertThat(branchA.get("/api/students/" + studentA).status()).isEqualTo(200);
        var other = branchA.get("/api/students/" + studentB);
        assertThat(other.status()).as(other.toString()).isEqualTo(403);
        assertThat(other.<Integer>json("$.code")).isEqualTo(403001);
        // 列表只看得到自己分部的學生
        List<String> listed = branchA.get("/api/students?size=500").json("$.data.content[*].id");
        assertThat(listed).contains(studentA.toString()).doesNotContain(studentB.toString());
        // 其他分部學生的繳費單也看不到
        UUID billB = data.createBill(studentB, 2);
        assertThat(branchA.get("/api/bills/" + billB).status()).isEqualTo(403);
    }

    /**
     * T-16 權限矩陣：以 docs/security/endpoint-access-matrix.md 的規則（每個業務端點都由 @RequirePermission 控管）為預期，
     * 用只有 STUDENT:READ 的分部帳號呼叫每一個需要權限的端點：權限碼不是 STUDENT:READ 的一律 403；
     * 是 STUDENT:READ 的無參數 GET 端點回 200。總部管理員呼叫同一批無參數 GET 端點不得出現 401／403。
     */
    @Test
    void T16_permission_matrix_against_real_roles() {
        UUID dept = data.createBranchDept();
        var account = data.createAccount(dept, List.of("STUDENT:READ"));
        ApiClient branch = api(data.login(baseUrl, account).json("$.data.accessToken"));
        List<String> wrong = new ArrayList<>();
        Set<String> checked = new TreeSet<>();

        for (Map.Entry<RequestMappingInfo, HandlerMethod> entry : handlerMapping.getHandlerMethods().entrySet()) {
            RequirePermission permission = entry.getValue().getMethodAnnotation(RequirePermission.class);
            if (permission == null) {
                continue;
            }
            RequestMethod method = entry.getKey().getMethodsCondition().getMethods().iterator().next();
            HandlerMethod handler = entry.getValue();
            boolean hasBody = java.util.Arrays.stream(handler.getMethodParameters())
                .anyMatch(p -> p.hasParameterAnnotation(org.springframework.web.bind.annotation.RequestBody.class));
            boolean consumesJson = !entry.getKey().getConsumesCondition().isEmpty();
            StringBuilder query = new StringBuilder();
            Map<String, Class<?>> pathTypes = new java.util.HashMap<>();
            for (var parameter : handler.getMethodParameters()) {
                var rp = parameter.getParameterAnnotation(org.springframework.web.bind.annotation.RequestParam.class);
                if (rp != null && rp.required()
                    && org.springframework.web.bind.annotation.ValueConstants.DEFAULT_NONE.equals(rp.defaultValue())) {
                    String name = !rp.name().isEmpty() ? rp.name() : !rp.value().isEmpty() ? rp.value() : parameter.getParameterName();
                    query.append(query.isEmpty() ? "?" : "&").append(name).append('=').append(sample(parameter.getParameterType()));
                }
                var pv = parameter.getParameterAnnotation(org.springframework.web.bind.annotation.PathVariable.class);
                if (pv != null) {
                    String name = !pv.name().isEmpty() ? pv.name() : !pv.value().isEmpty() ? pv.value() : parameter.getParameterName();
                    pathTypes.put(name, parameter.getParameterType());
                }
            }
            for (String pattern : entry.getKey().getPatternValues()) {
                Matcher var = Pattern.compile("\\{([^}:]+)(:[^}]*)?}").matcher(pattern);
                StringBuilder filled = new StringBuilder();
                while (var.find()) {
                    var.appendReplacement(filled, sample(pathTypes.getOrDefault(var.group(1), UUID.class)));
                }
                var.appendTail(filled);
                String path = filled + query.toString();
                boolean noVars = !pattern.contains("{");
                boolean noRequiredParams = query.isEmpty();
                if (!permission.value().equals("STUDENT:READ")) {
                    // 帶合法 JSON 物件與必要參數讓參數解析通過；權限檢查在呼叫方法前執行，被擋下時不會寫入資料。
                    // @Valid 的必填欄位若缺漏，Bean Validation 會在權限檢查前回 400 — 視為「沒有被執行」也可接受。
                    var response = branch.send(method.name(), path, hasBody || consumesJson ? "{}" : null, Map.of());
                    checked.add(method + " " + pattern + " → " + permission.value());
                    boolean validationFirst = hasBody && response.status() == 400;
                    if (response.status() != 403 && !validationFirst) {
                        wrong.add("預期 403：" + method + " " + pattern + " 實際 " + response.status());
                    }
                } else if (method == RequestMethod.GET && noVars && noRequiredParams) {
                    var response = branch.get(path);
                    checked.add(method + " " + pattern + " → " + permission.value());
                    if (response.status() != 200) {
                        wrong.add("預期 200：" + method + " " + pattern + " 實際 " + response.status());
                    }
                }
                if (method == RequestMethod.GET && noVars && noRequiredParams) {
                    var hq = admin.get(path);
                    if (hq.status() == 401 || hq.status() == 403) {
                        wrong.add("總部不應被擋：" + method + " " + pattern + " 實際 " + hq.status());
                    }
                }
            }
        }
        assertThat(checked).hasSizeGreaterThan(150);
        assertThat(wrong).isEmpty();
    }

    // ------------------------------------------------------------------ BR-14＋BR-11

    @Test
    void BR14_BR11_operation_log_never_contains_plain_password_or_token_after_login_and_password_change() throws Exception {
        var account = data.createAccount(data.createBranchDept(), List.of("STUDENT:READ"));
        String email = "e2e-" + UUID.randomUUID().toString().substring(0, 8) + "@example.test";
        jdbc.update("update \"user\" set email = ? where id = ?", email, account.userId());
        var login = data.login(baseUrl, account);
        String accessToken = login.json("$.data.accessToken");
        String refreshToken = cookieValue(refreshCookie(login));
        api(accessToken).get("/api/students");

        // BR-11：經 Mailpit 取得驗證碼，再變更密碼；長度 7 被拒、長度 8 成功
        var anonymous = new ApiClient(baseUrl, null);
        assertThat(anonymous.get("/api/auth/password/change/code?mail=" + email).status()).isEqualTo(200);
        String code = latestResetCode(email);
        String tooShort = "Ab1!xyz";
        String newPassword = "Xp" + randomSecret(6).replaceAll("[^A-Za-z0-9]", "") + "!";
        var rejected = anonymous.post("/api/auth/password/change",
            "{\"code\":\"" + code + "\",\"password\":\"" + tooShort + "\"}");
        assertThat(rejected.status()).isEqualTo(400);
        var changed = anonymous.post("/api/auth/password/change",
            "{\"code\":\"" + code + "\",\"password\":\"" + newPassword + "\"}");
        assertThat(changed.status()).isEqualTo(200);
        assertThat(data.login(baseUrl, new TestData.Account(account.userId(), account.account(), newPassword,
            account.roleId())).status()).isEqualTo(200);
        assertThat(data.login(baseUrl, account).status()).as("舊密碼不能再登入").isEqualTo(401);

        // BR-14：所有 /api/ 請求都寫入 operation_log，且找不到明文密碼或 Token
        Integer loginLogs = waitForCount("select count(*) from operation_log where path = '/api/auth/login'");
        assertThat(loginLogs).isGreaterThan(0);
        Map<String, String> secrets = Map.of("舊密碼", account.password(), "新密碼", newPassword,
            "過短密碼", tooShort, "Access Token", accessToken, "Refresh Token", refreshToken);
        List<String> leaked = new ArrayList<>();
        secrets.forEach((name, secret) -> {
            if (countLogsContaining(secret) > 0) {
                leaked.add(name);
            }
        });
        assertThat(leaked).as("operation_log 不得含有明文密碼或 Token（BR-14）").isEmpty();
        // 觀察（規則疑義）：重設密碼驗證碼欄位名為 code，不在遮蔽清單內；BR-14 只要求密碼與 Token
        System.out.println("[BR-14 觀察] 重設密碼驗證碼出現在 operation_log 的筆數＝" + countLogsContaining(code));
        Integer masked = jdbc.queryForObject(
            "select count(*) from operation_log where path = '/api/auth/login' and request_body::text like '%***MASKED***%'",
            Integer.class);
        assertThat(masked).isGreaterThan(0);
    }

    // ------------------------------------------------------------------ 輔助

    private ApiClient.Response refresh(String refreshToken) {
        return new ApiClient(baseUrl, null).send("POST", "/api/auth/refresh", null,
            Map.of("Cookie", "refresh_token=" + refreshToken));
    }

    private static String refreshCookie(ApiClient.Response response) {
        return response.setCookies().stream().filter(c -> c.startsWith("refresh_token=")).findFirst().orElseThrow();
    }

    private static String cookieValue(String setCookie) {
        return setCookie.substring("refresh_token=".length(), setCookie.indexOf(';'));
    }

    private int countLogsContaining(String value) {
        return jdbc.queryForObject("""
            select count(*) from operation_log
            where coalesce(request_body::text, '') like ? or coalesce(request_headers::text, '') like ?
               or coalesce(query_string, '') like ?
            """, Integer.class, "%" + value + "%", "%" + value + "%", "%" + value + "%");
    }

    /** 依參數型別產生合法的範例值，讓請求能通過參數解析、抵達權限檢查。 */
    private static String sample(Class<?> type) {
        if (type == Integer.class || type == int.class || type == Long.class || type == long.class
            || type == java.math.BigDecimal.class) {
            return "1";
        }
        if (type == Boolean.class || type == boolean.class) {
            return "true";
        }
        if (type == java.time.LocalDate.class) {
            return "2026-01-05";
        }
        if (type == java.time.LocalDateTime.class) {
            return "2026-01-05T10:00:00";
        }
        if (type == java.time.LocalTime.class) {
            return "10:00";
        }
        if (type.isEnum()) {
            return ((Enum<?>) type.getEnumConstants()[0]).name();
        }
        if (type == String.class) {
            return "e2e";
        }
        return UUID.randomUUID().toString();
    }

    /** 等到系統時鐘進入下一秒（最多 1 秒），讓之後簽發的 Token 與先前的 iat 不同。 */
    private static void waitForNextSecond() {
        long second = Instant.now().getEpochSecond();
        while (Instant.now().getEpochSecond() == second) {
            Thread.onSpinWait();
        }
    }

    private Integer waitForCount(String sql) {
        long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
        Integer count = 0;
        while (System.nanoTime() < deadline && (count = jdbc.queryForObject(sql, Integer.class)) == 0) {
            Thread.onSpinWait();
        }
        return count;
    }

    private String latestResetCode(String email) throws Exception {
        HttpClient http = HttpClient.newHttpClient();
        String base = "http://" + MAILPIT.getHost() + ":" + MAILPIT.getMappedPort(8025);
        String search = http.send(HttpRequest.newBuilder(URI.create(base + "/api/v1/search?query=to:" + email)).build(),
            HttpResponse.BodyHandlers.ofString()).body();
        String id = com.jayway.jsonpath.JsonPath.read(search, "$.messages[0].ID");
        String message = http.send(HttpRequest.newBuilder(URI.create(base + "/api/v1/message/" + id)).build(),
            HttpResponse.BodyHandlers.ofString()).body();
        String text = com.jayway.jsonpath.JsonPath.read(message, "$.Text");
        Matcher matcher = Pattern.compile("\\b(\\d{6})\\b").matcher(text);
        assertThat(matcher.find()).as("郵件內容含 6 碼驗證碼").isTrue();
        return matcher.group(1);
    }
}
