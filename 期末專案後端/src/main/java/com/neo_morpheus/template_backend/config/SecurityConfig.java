package com.neo_morpheus.template_backend.config;

import com.neo_morpheus.template_backend.app.OperationLog.OperationLogFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final OperationLogFilter operationLogFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter, OperationLogFilter operationLogFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.operationLogFilter = operationLogFilter;
    }

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(
                    "/api/auth/**",
                    "/swagger-ui/**",
                    "/swagger-ui.html",
                    "/v3/api-docs/**"
                ).permitAll()
                .anyRequest().authenticated()
            )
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

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
