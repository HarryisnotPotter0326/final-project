package com.neo_morpheus.template_backend.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neo_morpheus.template_backend.app.OperationLog.OperationLogFilter;
import com.neo_morpheus.template_backend.app.OperationLog.OperationLogService;
import com.neo_morpheus.template_backend.app.Permission.Domain.Permission;
import com.neo_morpheus.template_backend.app.Permission.PermissionService;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeAspect;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeService;
import com.neo_morpheus.template_backend.common.Annotation.Permission.PermissionAspect;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.GlobalExceptionHandler;
import com.neo_morpheus.template_backend.config.ApiAuthenticationEntryPoint;
import com.neo_morpheus.template_backend.config.JacksonConfig;
import com.neo_morpheus.template_backend.config.JwtAuthenticationFilter;
import com.neo_morpheus.template_backend.config.SecurityConfig;
import com.neo_morpheus.template_backend.utils.JwtUtils;
import com.jayway.jsonpath.JsonPath;
import java.io.IOException;
import java.lang.reflect.Constructor;
import java.lang.reflect.Parameter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;
import org.mockito.Mockito;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.AutowireCapableBeanFactory;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.beans.factory.support.BeanDefinitionBuilder;
import org.springframework.beans.factory.support.BeanDefinitionRegistry;
import org.springframework.beans.factory.support.BeanDefinitionRegistryPostProcessor;
import org.springframework.beans.factory.support.RootBeanDefinition;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.context.annotation.Import;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.junit.jupiter.web.SpringJUnitWebConfig;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ValueConstants;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * T-05 API 測試（BR-12 存取控制）。
 *
 * <p>以真實的 SecurityFilterChain、JwtAuthenticationFilter、PermissionAspect、DeptScopeAspect、
 * GlobalExceptionHandler 載入全部 31 個 Controller；Controller 依賴的 Service 一律以 mock 取代
 * （被測物是「HTTP 入口＋權限檢查」，不是 Service）。端點清單由 RequestMappingHandlerMapping 產生，
 * 與 scripts/audit-controller-access.sh 的掃描結果對照。
 *
 * <p>預期結果依 BR-12：沒帶 Token 401；缺少權限 403；分部範圍為空 403；@Valid 不合法內容 400，
 * 錯誤格式為 ApiResponse（status=false、code=400001）。
 */
@SpringJUnitWebConfig(ControllerAccessApiTest.TestConfig.class)
@TestPropertySource(properties = "management.server.port=8081")
class ControllerAccessApiTest {

    static final String APP_PACKAGE = "com.neo_morpheus.template_backend.app";
    static final String VALID_TOKEN = "e2e-valid-token";
    static final Set<String> CONTROLLERS_WITHOUT_PERMISSION = Set.of("AuthController", "FrontendRouteAccessController");
    // BR-12：12 個使用 @DeptRequire 的 Controller
    static final Set<String> DEPT_SCOPED_CONTROLLERS = Set.of(
        "TutorDutyController", "CourseController", "BillController", "CurriculumController",
        "CurriculumAlertController", "FrontendRouteAccessController", "StudentController",
        "TemplateController", "TutorCurriculumController", "HourlyWageController",
        "StatisticController", "SemesterTransferController");

    @Configuration
    @EnableWebMvc
    @EnableWebSecurity
    @EnableAspectJAutoProxy(proxyTargetClass = true)
    @Import({ SecurityConfig.class, JwtAuthenticationFilter.class, ApiAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, PermissionAspect.class, DeptScopeAspect.class })
    static class TestConfig {
        @Bean
        static BeanDefinitionRegistryPostProcessor controllerRegistrar() {
            return new ControllerWithMockedDependenciesRegistrar();
        }

        @Bean
        JwtUtils jwtUtils() {
            return mock(JwtUtils.class);
        }

        @Bean
        PermissionService permissionService() {
            return mock(PermissionService.class);
        }

        @Bean
        DeptScopeService deptScopeService() {
            return mock(DeptScopeService.class);
        }

        @Bean
        ObjectMapper objectMapper() {
            return new JacksonConfig().objectMapper();
        }

        @Bean
        OperationLogFilter operationLogFilter(ObjectMapper objectMapper) {
            OperationLogService logs = mock(OperationLogService.class);
            when(logs.resolveActorSnapshot(any(), any()))
                .thenReturn(new OperationLogService.ActorSnapshot(null, null, null, null, null, List.of(), List.of()));
            return new OperationLogFilter(logs, objectMapper, false, 65536);
        }
    }

    /** 掃描所有 @RestController，註冊 Controller 本身，並把它建構子需要、但尚未定義的型別註冊成 mock。 */
    static class ControllerWithMockedDependenciesRegistrar implements BeanDefinitionRegistryPostProcessor {
        private static final Set<String> PROVIDED = Set.of(
            JwtUtils.class.getName(), PermissionService.class.getName(), DeptScopeService.class.getName(),
            ObjectMapper.class.getName());

        @Override
        public void postProcessBeanDefinitionRegistry(BeanDefinitionRegistry registry) throws BeansException {
            ClassPathScanningCandidateComponentProvider scanner = new ClassPathScanningCandidateComponentProvider(false);
            scanner.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
            Set<String> mocked = new HashSet<>();
            for (var candidate : scanner.findCandidateComponents(APP_PACKAGE)) {
                Class<?> controller = load(candidate.getBeanClassName());
                RootBeanDefinition definition = new RootBeanDefinition(controller);
                definition.setAutowireMode(AutowireCapableBeanFactory.AUTOWIRE_CONSTRUCTOR);
                registry.registerBeanDefinition(controller.getSimpleName(), definition);
                Constructor<?> constructor = Arrays.stream(controller.getDeclaredConstructors())
                    .max(Comparator.comparingInt(Constructor::getParameterCount))
                    .orElseThrow();
                for (Class<?> dependency : constructor.getParameterTypes()) {
                    if (PROVIDED.contains(dependency.getName()) || !mocked.add(dependency.getName())) {
                        continue;
                    }
                    registry.registerBeanDefinition("mock:" + dependency.getName(), mockDefinition(dependency));
                }
            }
        }

        @SuppressWarnings({ "unchecked", "rawtypes" })
        private static org.springframework.beans.factory.config.BeanDefinition mockDefinition(Class type) {
            return BeanDefinitionBuilder.genericBeanDefinition(type, () -> Mockito.mock(type)).getBeanDefinition();
        }

        @Override
        public void postProcessBeanFactory(ConfigurableListableBeanFactory beanFactory) throws BeansException {
        }

        private static Class<?> load(String name) {
            try {
                return Class.forName(name);
            } catch (ClassNotFoundException ex) {
                throw new IllegalStateException(ex);
            }
        }
    }

    @Autowired WebApplicationContext context;
    @Autowired JwtUtils jwtUtils;
    @Autowired PermissionService permissionService;
    @Autowired DeptScopeService deptScopeService;
    @Autowired RequestMappingHandlerMapping handlerMapping;
    MockMvc mvc;

    private final UUID userId = UUID.randomUUID();
    private final UUID roleId = UUID.randomUUID();
    private final UUID deptId = UUID.randomUUID();

    @BeforeEach
    void setup() {
        reset(jwtUtils, permissionService, deptScopeService);
        when(jwtUtils.extractUsername(VALID_TOKEN)).thenReturn(userId.toString());
        when(jwtUtils.extractClaim(eq(VALID_TOKEN), any())).thenReturn(roleId.toString());
        when(jwtUtils.extractUsername(eq("tampered-token"))).thenThrow(new IllegalStateException("JWT signature does not match"));
        when(deptScopeService.resolveDeptIdsForCurrentUserRole()).thenReturn(Set.of(deptId));
        grantNothing();
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @AfterEach
    void cleanup() {
        SecurityContextHolder.clearContext();
        DeptScopeContext.clear();
    }

    // ------------------------------------------------------------------ 清單完整性

    @Test
    void BR12_controller_inventory_matches_rule_31_controllers_29_with_permission_12_dept_scoped() throws IOException {
        Map<String, List<Endpoint>> byController = endpointsByController();
        assertThat(byController).hasSize(31);

        long withPermission = byController.entrySet().stream()
            .filter(e -> e.getValue().stream().anyMatch(Endpoint::hasPermission))
            .count();
        assertThat(withPermission).isEqualTo(29);
        assertThat(byController.keySet()).containsAll(CONTROLLERS_WITHOUT_PERMISSION);
        CONTROLLERS_WITHOUT_PERMISSION.forEach(name ->
            assertThat(byController.get(name)).noneMatch(Endpoint::hasPermission));

        Set<String> deptScoped = new HashSet<>();
        byController.forEach((name, endpoints) -> {
            if (endpoints.stream().anyMatch(Endpoint::deptScoped)) {
                deptScoped.add(name);
            }
        });
        assertThat(deptScoped).containsExactlyInAnyOrderElementsOf(DEPT_SCOPED_CONTROLLERS);

        // 在 29 個 Controller 內，每個 handler 方法都要有 @RequirePermission（PermissionAspect 只攔方法層級）
        byController.forEach((name, endpoints) -> {
            if (!CONTROLLERS_WITHOUT_PERMISSION.contains(name)) {
                assertThat(endpoints).as(name).allMatch(Endpoint::hasPermission);
            }
        });
        writeInventory(byController);
    }

    // ------------------------------------------------------------------ 401：所有端點

    @TestFactory
    Stream<DynamicTest> BR12_every_secured_endpoint_without_token_returns_401() {
        return allEndpoints().stream()
            .filter(e -> !e.path().startsWith("/api/auth/"))
            .map(e -> dynamicTest(e.toString(), () -> {
                MockHttpServletResponse response = perform(e, null);
                assertThat(response.getStatus()).as(e.toString()).isEqualTo(401);
                assertThat(JsonPath.<Integer>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code"))
                    .isEqualTo(401001);
            }));
    }

    @TestFactory
    Stream<DynamicTest> BR12_tampered_token_returns_401_on_every_controller() {
        return representativeEndpoints().values().stream()
            .filter(e -> !e.path().startsWith("/api/auth/"))
            .map(e -> dynamicTest(e.controller() + " " + e, () ->
                assertThat(perform(e, "tampered-token").getStatus()).isEqualTo(401)));
    }

    // ------------------------------------------------------------------ 403：缺少權限

    @TestFactory
    Stream<DynamicTest> BR12_every_bodyless_endpoint_without_permission_returns_403() {
        return allEndpoints().stream()
            .filter(Endpoint::hasPermission)
            .filter(e -> !e.hasBody())
            .map(e -> dynamicTest(e.toString(), () -> {
                grantNothing();
                MockHttpServletResponse response = perform(e, VALID_TOKEN);
                assertThat(response.getStatus()).as(e.toString()).isEqualTo(403);
                assertThat(JsonPath.<Integer>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code"))
                    .isEqualTo(403001);
            }));
    }

    @TestFactory
    Stream<DynamicTest> BR12_permission_of_another_function_is_not_enough() {
        return representativeEndpoints().values().stream()
            .filter(Endpoint::hasPermission)
            .map(e -> dynamicTest(e.controller() + " " + e, () -> {
                // 只給「別的功能」的權限碼：仍然 403
                grant("OTHER:" + e.permission());
                assertThat(perform(e, VALID_TOKEN).getStatus()).isEqualTo(403);
            }));
    }

    // ------------------------------------------------------------------ 200：每個 Controller 一個代表端點

    @TestFactory
    Stream<DynamicTest> BR12_each_controller_representative_endpoint_200_401_403() {
        return representativeEndpoints().entrySet().stream()
            .map(entry -> dynamicTest(entry.getKey() + " " + entry.getValue(), () -> {
                Endpoint e = entry.getValue();
                boolean open = e.path().startsWith("/api/auth/");
                if (!open) {
                    assertThat(perform(e, null).getStatus()).as("未登入").isEqualTo(401);
                }
                if (e.hasPermission()) {
                    grantNothing();
                    assertThat(perform(e, VALID_TOKEN).getStatus()).as("缺權限").isEqualTo(403);
                    grant(e.permission());
                }
                MockHttpServletResponse ok = perform(e, VALID_TOKEN);
                assertThat(ok.getStatus()).as("正常 " + ok.getContentAsString(StandardCharsets.UTF_8)).isEqualTo(200);
            }));
    }

    // ------------------------------------------------------------------ 403：分部範圍

    @TestFactory
    Stream<DynamicTest> BR12_dept_scoped_controller_with_empty_scope_returns_403() {
        return representativeEndpoints().values().stream()
            .filter(Endpoint::deptScoped)
            .map(e -> dynamicTest(e.controller() + " " + e, () -> {
                if (e.hasPermission()) {
                    grant(e.permission());
                }
                when(deptScopeService.resolveDeptIdsForCurrentUserRole()).thenReturn(Set.of());
                MockHttpServletResponse response = perform(e, VALID_TOKEN);
                assertThat(response.getStatus()).isEqualTo(403);
                assertThat(JsonPath.<Integer>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code"))
                    .isEqualTo(403001);
            }));
    }

    // ------------------------------------------------------------------ 400：不合法的查詢參數

    @Test
    @org.junit.jupiter.api.Disabled("DEF-04 缺少必要查詢參數或參數型別錯誤時，GlobalExceptionHandler 沒有對應處理，"
        + "落到 Exception → 500 INTERNAL_ERROR（應為 400 INVALID_PARAMETER，與 @Valid 錯誤一致）")
    void DEF04_missing_or_mistyped_query_parameter_returns_400_not_500() throws Exception {
        grant("TEACHER:READ");
        var missing = mvc.perform(request(HttpMethod.GET, "/api/teachers/course/selection")
            .header("Authorization", "Bearer " + VALID_TOKEN)).andReturn().getResponse();
        var mistyped = mvc.perform(request(HttpMethod.GET, "/api/teachers/course/selection")
            .param("date", "2026-01-05").param("startTime", "not-a-time").param("endTime", "11:00")
            .header("Authorization", "Bearer " + VALID_TOKEN)).andReturn().getResponse();

        assertThat(missing.getStatus()).as("缺少必要參數").isEqualTo(400);
        assertThat(mistyped.getStatus()).as("參數型別錯誤").isEqualTo(400);
        assertThat(JsonPath.<Integer>read(mistyped.getContentAsString(StandardCharsets.UTF_8), "$.code")).isEqualTo(400001);
    }

    // ------------------------------------------------------------------ 400：@Valid 不合法內容

    @TestFactory
    Stream<DynamicTest> T05_each_valid_controller_rejects_invalid_create_body_with_400() {
        // 每個 Controller 優先挑 POST（新增）端點；SemesterTransferController 只有 PUT /settings 使用 @Valid
        Map<String, Endpoint> createEndpoints = new TreeMap<>();
        Comparator<Endpoint> preference = Comparator
            .comparingInt((Endpoint e) -> e.httpMethod() == HttpMethod.POST ? 0 : 1)
            .thenComparingInt(e -> e.path().length());
        for (Endpoint e : allEndpoints()) {
            if (e.validBody()) {
                createEndpoints.merge(e.controller(), e, (a, b) -> preference.compare(a, b) <= 0 ? a : b);
            }
        }
        assertThat(createEndpoints).as("使用 @Valid 的 Controller 數").hasSize(27);
        return createEndpoints.values().stream()
            .map(e -> dynamicTest(e.controller() + " " + e, () -> {
                if (e.hasPermission()) {
                    grant(e.permission());
                }
                MockHttpServletResponse response = perform(e, VALID_TOKEN, invalidBodyFor(e));
                String json = response.getContentAsString(StandardCharsets.UTF_8);
                assertThat(response.getStatus()).as(json).isEqualTo(400);
                assertThat(JsonPath.<Boolean>read(json, "$.status")).isFalse();
                assertThat(JsonPath.<Integer>read(json, "$.code")).isEqualTo(400001);
                assertThat(JsonPath.<String>read(json, "$.message")).isNotBlank();
                assertThat(JsonPath.<Object>read(json, "$.timestamp")).isNotNull();
            }));
    }

    // ================================================================== 輔助

    record Endpoint(String controller, HttpMethod httpMethod, String path, HandlerMethod handler) {
        boolean hasPermission() {
            return permission() != null;
        }

        String permission() {
            RequirePermission annotation = handler.getMethodAnnotation(RequirePermission.class);
            return annotation == null ? null : annotation.value();
        }

        boolean deptScoped() {
            return handler.hasMethodAnnotation(DeptRequire.class)
                || AnnotatedElementUtils.hasAnnotation(handler.getBeanType(), DeptRequire.class);
        }

        boolean hasBody() {
            return Arrays.stream(handler.getMethod().getParameters()).anyMatch(p -> p.isAnnotationPresent(RequestBody.class));
        }

        boolean validBody() {
            return Arrays.stream(handler.getMethod().getParameters()).anyMatch(p -> p.isAnnotationPresent(RequestBody.class)
                && (p.isAnnotationPresent(jakarta.validation.Valid.class)
                    || p.isAnnotationPresent(org.springframework.validation.annotation.Validated.class)));
        }

        Class<?> bodyType() {
            return Arrays.stream(handler.getMethod().getParameters())
                .filter(p -> p.isAnnotationPresent(RequestBody.class))
                .map(Parameter::getType)
                .findFirst().orElse(null);
        }

        @Override
        public String toString() {
            return httpMethod + " " + path + " → " + handler.getMethod().getName();
        }
    }

    private List<Endpoint> allEndpoints() {
        List<Endpoint> endpoints = new ArrayList<>();
        for (Map.Entry<RequestMappingInfo, HandlerMethod> entry : handlerMapping.getHandlerMethods().entrySet()) {
            HandlerMethod handler = entry.getValue();
            if (!handler.getBeanType().getName().startsWith(APP_PACKAGE)) {
                continue;
            }
            RequestMappingInfo info = entry.getKey();
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            HttpMethod method = methods.isEmpty() ? HttpMethod.GET : methods.iterator().next().asHttpMethod();
            for (String pattern : info.getPatternValues()) {
                endpoints.add(new Endpoint(handler.getBeanType().getSimpleName(), method, pattern, handler));
            }
        }
        endpoints.sort(Comparator.comparing(Endpoint::controller).thenComparing(Endpoint::path)
            .thenComparing(e -> e.httpMethod().name()));
        return endpoints;
    }

    private Map<String, List<Endpoint>> endpointsByController() {
        Map<String, List<Endpoint>> result = new TreeMap<>();
        for (Endpoint e : allEndpoints()) {
            result.computeIfAbsent(e.controller(), ignored -> new ArrayList<>()).add(e);
        }
        return result;
    }

    /** 每個 Controller 挑一個不需 Request Body 的 GET 端點：優先 GET /{id}，其次參數最少的 GET。 */
    private Map<String, Endpoint> representativeEndpoints() {
        Map<String, Endpoint> result = new TreeMap<>();
        for (Map.Entry<String, List<Endpoint>> entry : endpointsByController().entrySet()) {
            entry.getValue().stream()
                .filter(e -> e.httpMethod() == HttpMethod.GET && !e.hasBody())
                .filter(e -> !e.path().contains("export") && !e.path().contains("captcha") && !e.path().contains("code"))
                .min(Comparator.comparingInt((Endpoint e) -> e.path().endsWith("/{id}") ? 0 : 1)
                    .thenComparingInt(e -> e.handler().getMethod().getParameterCount())
                    .thenComparing(Endpoint::path))
                .ifPresent(e -> result.put(entry.getKey(), e));
            if (!result.containsKey(entry.getKey())) {
                // 沒有 GET 的 Controller（例如 AuthController）：用不需 Body 的 POST
                entry.getValue().stream().filter(e -> !e.hasBody()).findFirst()
                    .ifPresent(e -> result.put(entry.getKey(), e));
            }
        }
        // AuthController 的代表端點：/api/auth/logout（不需 Token、不需 Body）
        endpointsByController().get("AuthController").stream()
            .filter(e -> e.path().endsWith("/logout")).findFirst()
            .ifPresent(e -> result.put("AuthController", e));
        return result;
    }

    private MockHttpServletResponse perform(Endpoint e, String token) throws Exception {
        return perform(e, token, e.hasBody() ? "{}" : null);
    }

    private MockHttpServletResponse perform(Endpoint e, String token, String body) throws Exception {
        MockHttpServletRequestBuilder builder = request(e.httpMethod(), fillPath(e));
        for (Parameter parameter : e.handler().getMethod().getParameters()) {
            RequestParam param = parameter.getAnnotation(RequestParam.class);
            if (param != null && param.required() && ValueConstants.DEFAULT_NONE.equals(param.defaultValue())) {
                String name = !param.name().isEmpty() ? param.name() : !param.value().isEmpty() ? param.value() : parameter.getName();
                builder.param(name, sampleValue(parameter.getType()));
            }
        }
        if (body != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        MockHttpServletResponse response = mvc.perform(builder).andReturn().getResponse();
        SecurityContextHolder.clearContext();
        return response;
    }

    private String fillPath(Endpoint e) {
        Map<String, Class<?>> pathTypes = new LinkedHashMap<>();
        for (Parameter parameter : e.handler().getMethod().getParameters()) {
            PathVariable variable = parameter.getAnnotation(PathVariable.class);
            if (variable != null) {
                String name = !variable.name().isEmpty() ? variable.name() : !variable.value().isEmpty() ? variable.value() : parameter.getName();
                pathTypes.put(name, parameter.getType());
            }
        }
        String path = e.path();
        java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("\\{([^}:]+)(:[^}]*)?}").matcher(path);
        StringBuilder sb = new StringBuilder();
        while (matcher.find()) {
            Class<?> type = pathTypes.getOrDefault(matcher.group(1), UUID.class);
            matcher.appendReplacement(sb, sampleValue(type));
        }
        matcher.appendTail(sb);
        return sb.toString();
    }

    private static String sampleValue(Class<?> type) {
        if (type == UUID.class || Collection.class.isAssignableFrom(type) || type.isArray()) {
            return UUID.randomUUID().toString();
        }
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
        return "測試";
    }

    /**
     * 新增端點的不合法內容：預設送空物件（必填欄位缺漏）。
     * 必填欄位沒有標註的 DTO 改送違反既有限制的內容：
     * BillCreateModal 的 comment 超過 1000 字（@ValidComment）；HourlyWageCalculateModal 的 formal 不是「儲備／正式」（BR-15）。
     */
    private static final Map<String, String> INVALID_BODY_OVERRIDES = Map.of(
        "BillController", "{\"comment\":\"" + "測".repeat(1001) + "\"}",
        "HourlyWageController", "{\"formal\":\"兼職\"}");

    private String invalidBodyFor(Endpoint e) {
        if (INVALID_BODY_OVERRIDES.containsKey(e.controller())) {
            return INVALID_BODY_OVERRIDES.get(e.controller());
        }
        Class<?> bodyType = e.bodyType();
        boolean hasConstraint = bodyType != null && Arrays.stream(bodyType.getDeclaredFields()).anyMatch(f ->
            Arrays.stream(f.getAnnotations()).anyMatch(a -> a.annotationType().getPackageName().startsWith("jakarta.validation")
                || a.annotationType().getPackageName().contains("Annotation.Validation")));
        return hasConstraint ? "{}" : "[";
    }

    private void grantNothing() {
        when(permissionService.fetchPermissionsByUserIdAndRoleId(any(), any()))
            .thenReturn(reactor.core.publisher.Mono.just(Set.of()));
    }

    private void grant(String code) {
        Permission permission = new Permission();
        permission.setId(UUID.randomUUID());
        permission.setCode(code);
        when(permissionService.fetchPermissionsByUserIdAndRoleId(any(), any()))
            .thenReturn(reactor.core.publisher.Mono.just(Set.of(permission)));
    }

    private void writeInventory(Map<String, List<Endpoint>> byController) throws IOException {
        StringBuilder sb = new StringBuilder("| Controller | 方法 | 路徑 | @RequirePermission | @DeptRequire | @Valid Body |\n|---|---|---|---|---|---|\n");
        byController.forEach((name, endpoints) -> endpoints.forEach(e -> sb.append("| ").append(name).append(" | ")
            .append(e.httpMethod()).append(" | `").append(e.path()).append("` | ")
            .append(e.hasPermission() ? e.permission() : "—").append(" | ")
            .append(e.deptScoped() ? "V" : "").append(" | ")
            .append(e.validBody() ? "V" : "").append(" |\n")));
        Path out = Path.of("target", "quality", "api-endpoint-inventory.md");
        Files.createDirectories(out.getParent());
        Files.writeString(out, sb.toString(), StandardCharsets.UTF_8);
    }
}
