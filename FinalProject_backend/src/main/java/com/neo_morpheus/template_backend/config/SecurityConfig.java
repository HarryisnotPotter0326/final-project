package com.neo_morpheus.template_backend.config;

import com.neo_morpheus.template_backend.app.OperationLog.OperationLogFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final OperationLogFilter operationLogFilter;
    private final ApiAuthenticationEntryPoint authenticationEntryPoint;

    public SecurityConfig(
        JwtAuthenticationFilter jwtAuthenticationFilter,
        OperationLogFilter operationLogFilter,
        ApiAuthenticationEntryPoint authenticationEntryPoint
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.operationLogFilter = operationLogFilter;
        this.authenticationEntryPoint = authenticationEntryPoint;
    }

    @Bean
    SecurityFilterChain filterChain(
        HttpSecurity http,
        @Value("${management.server.port:-1}") int managementPort
    ) throws Exception {
        var monitoringPath = PathPatternRequestMatcher.pathPattern(HttpMethod.GET, "/actuator/health/monitoring");
        RequestMatcher localMonitoring = request -> request.getLocalPort() == managementPort
            && "127.0.0.1".equals(request.getLocalAddr())
            && "127.0.0.1".equals(request.getRemoteAddr())
            && monitoringPath.matches(request);

        http
            .csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(localMonitoring).permitAll()
                .requestMatchers(
                    "/api/auth/**",
                    "/swagger-ui/**",
                    "/swagger-ui.html",
                    "/v3/api-docs/**"
                ).permitAll()
                .anyRequest().authenticated()
            )
            // 未登入或 Token 無效：回 401（預設會回 403，前端便不會刷新 Token）
            .exceptionHandling(ex -> ex.authenticationEntryPoint(authenticationEntryPoint))
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterAfter(operationLogFilter, JwtAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    FilterRegistrationBean<OperationLogFilter> operationLogFilterRegistration(OperationLogFilter filter) {
        FilterRegistrationBean<OperationLogFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }
}
