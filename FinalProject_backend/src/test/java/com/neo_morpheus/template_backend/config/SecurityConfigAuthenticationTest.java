package com.neo_morpheus.template_backend.config;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neo_morpheus.template_backend.app.OperationLog.OperationLogFilter;
import com.neo_morpheus.template_backend.app.OperationLog.OperationLogService;
import com.neo_morpheus.template_backend.common.GlobalExceptionHandler;
import com.neo_morpheus.template_backend.utils.JwtUtils;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.junit.jupiter.web.SpringJUnitWebConfig;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;

// 以實際之 SecurityFilterChain 驗證：未登入或 Token 無效回 401，權限不足仍回 403
@SpringJUnitWebConfig(SecurityConfigAuthenticationTest.TestConfig.class)
@TestPropertySource(properties = "management.server.port=8081")
class SecurityConfigAuthenticationTest {

    @Configuration
    @EnableWebMvc
    @EnableWebSecurity
    @Import({ SecurityConfig.class, JwtAuthenticationFilter.class, ApiAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, ProbeController.class })
    static class TestConfig {
        @Bean
        JwtUtils jwtUtils() {
            return mock(JwtUtils.class);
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

    @RestController
    static class ProbeController {
        @GetMapping("/api/probe")
        String ok() {
            return "ok";
        }

        @GetMapping("/api/probe/forbidden")
        String forbidden() {
            throw new SecurityException("您沒有此功能的權限: BILL:UPDATE");
        }

        @GetMapping("/api/auth/probe")
        String open() {
            return "open";
        }

        @GetMapping("/actuator/health/monitoring")
        String monitoring() {
            return "up";
        }
    }

    @Autowired WebApplicationContext context;
    @Autowired JwtUtils jwtUtils;
    MockMvc mvc;

    @BeforeEach
    void setup() {
        reset(jwtUtils);
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @AfterEach
    void cleanup() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void missingTokenReturns401ApiResponse() throws Exception {
        mvc.perform(get("/api/probe"))
            .andExpect(status().isUnauthorized())
            .andExpect(header().string("WWW-Authenticate", "Bearer"))
            .andExpect(content().contentTypeCompatibleWith("application/json"))
            .andExpect(jsonPath("$.code").value(401001))
            .andExpect(jsonPath("$.status").value(false))
            .andExpect(jsonPath("$.message").value(ApiAuthenticationEntryPoint.MESSAGE));
    }

    @Test
    void invalidOrExpiredTokenReturns401SoFrontendCanRefresh() throws Exception {
        when(jwtUtils.extractUsername("expired-token")).thenThrow(new IllegalStateException("JWT expired"));

        mvc.perform(get("/api/probe").header("Authorization", "Bearer expired-token"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value(401001));
    }

    @Test
    void validTokenReachesController() throws Exception {
        when(jwtUtils.extractUsername("valid-token")).thenReturn(UUID.randomUUID().toString());

        mvc.perform(get("/api/probe").header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk())
            .andExpect(content().string("ok"));
    }

    @Test
    void missingPermissionStillReturns403() throws Exception {
        when(jwtUtils.extractUsername("valid-token")).thenReturn(UUID.randomUUID().toString());

        mvc.perform(get("/api/probe/forbidden").header("Authorization", "Bearer valid-token"))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value(403001));
    }

    @Test
    void authEndpointsStayOpenWithoutToken() throws Exception {
        mvc.perform(get("/api/auth/probe"))
            .andExpect(status().isOk())
            .andExpect(content().string("open"));
    }

    @Test
    void monitoringHealthIsReadableOnTheLoopbackManagementPort() throws Exception {
        mvc.perform(get("/actuator/health/monitoring").with(socket("127.0.0.1", "127.0.0.1", 8081)))
            .andExpect(status().isOk())
            .andExpect(content().string("up"));
    }

    @Test
    void monitoringHealthRequiresAuthFromTheNetworkEvenWithForwardingHeaders() throws Exception {
        mvc.perform(get("/actuator/health/monitoring")
                .with(socket("192.0.2.10", "127.0.0.1", 8081))
                .header("X-Forwarded-For", "127.0.0.1"))
            .andExpect(status().isUnauthorized());
        mvc.perform(get("/actuator/health/monitoring").with(socket("127.0.0.1", "192.0.2.20", 8081)))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void monitoringHealthDoesNotAllowUnauthenticatedAccessOnTheApplicationPort() throws Exception {
        mvc.perform(get("/actuator/health/monitoring").with(socket("127.0.0.1", "127.0.0.1", 8080)))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void otherManagementRequestsStillRequireAuthenticationOnLoopback() throws Exception {
        var localManagement = socket("127.0.0.1", "127.0.0.1", 8081);
        mvc.perform(get("/actuator/health").with(localManagement)).andExpect(status().isUnauthorized());
        mvc.perform(get("/actuator/health/monitoring/db").with(localManagement)).andExpect(status().isUnauthorized());
        mvc.perform(get("/actuator/metrics").with(localManagement)).andExpect(status().isUnauthorized());
        mvc.perform(post("/actuator/health/monitoring").with(localManagement)).andExpect(status().isUnauthorized());
    }

    private static RequestPostProcessor socket(String remoteAddress, String localAddress, int localPort) {
        return request -> {
            request.setRemoteAddr(remoteAddress);
            request.setLocalAddr(localAddress);
            request.setLocalPort(localPort);
            return request;
        };
    }
}
