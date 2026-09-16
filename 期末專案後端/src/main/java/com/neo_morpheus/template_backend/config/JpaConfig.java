package com.neo_morpheus.template_backend.config;

import com.neo_morpheus.template_backend.common.BaseRepositoryImpl;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

@Configuration
@EnableJpaAuditing
@EnableJpaRepositories(
    basePackages = "com.neo_morpheus.template_backend",
    repositoryBaseClass = BaseRepositoryImpl.class
)
public class JpaConfig {
    
}
