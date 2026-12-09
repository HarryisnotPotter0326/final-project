package com.neo_morpheus.template_backend.config;

import com.neo_morpheus.template_backend.common.CacheNames;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.GenericJacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import tools.jackson.databind.jsontype.BasicPolymorphicTypeValidator;
import tools.jackson.databind.jsontype.PolymorphicTypeValidator;

@Configuration
@EnableCaching
public class RedisCacheConfig implements CachingConfigurer {

    /** Redis 故障時主檔快取改查資料庫（Q-17），見 ResilientCacheErrorHandler。 */
    @Override
    public CacheErrorHandler errorHandler() {
        return new ResilientCacheErrorHandler();
    }

    @Bean
    public CacheManager cacheManager(
        RedisConnectionFactory redisConnectionFactory,
        @Value("${app.cache.master-data-ttl-minutes:360}") long masterDataTtlMinutes,
        @Value("${app.env:default}") String appEnv,
        @Value("${app.cache.prefix-version:v2}") String cachePrefixVersion
    ) {
        PolymorphicTypeValidator typeValidator = BasicPolymorphicTypeValidator.builder()
            .allowIfSubType("com.neo_morpheus.template_backend")
            .allowIfSubType("java.util")
            .allowIfSubType("java.time")
            .build();

        RedisCacheConfiguration defaultConfig = RedisCacheConfiguration.defaultCacheConfig()
            .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(
                GenericJacksonJsonRedisSerializer.builder()
                    .enableDefaultTyping(typeValidator)
                    .build()
            ))
            .computePrefixWith(cacheName -> appEnv + "::" + cachePrefixVersion + "::" + cacheName + "::")
            .entryTtl(Duration.ofMinutes(masterDataTtlMinutes));

        Map<String, RedisCacheConfiguration> cacheConfigs = Map.ofEntries(
            Map.entry(CacheNames.SUBJECT_BY_ID, defaultConfig),
            Map.entry(CacheNames.SUBJECT_SELECTIONS, defaultConfig),
            Map.entry(CacheNames.TEACHER_LEVEL_BY_ID, defaultConfig),
            Map.entry(CacheNames.TEACHER_LEVEL_SELECTIONS, defaultConfig),
            Map.entry(CacheNames.NUMBERS_OF_WEEK_BY_ID, defaultConfig),
            Map.entry(CacheNames.NUMBERS_OF_WEEK_SELECTIONS, defaultConfig),
            Map.entry(CacheNames.GRADE_BY_ID, defaultConfig),
            Map.entry(CacheNames.GRADE_SELECTIONS, defaultConfig),
            Map.entry(CacheNames.GRADE_ORDERED_LIST, defaultConfig),
            Map.entry(CacheNames.TEACHING_METHOD_BY_ID, defaultConfig),
            Map.entry(CacheNames.TEACHING_METHOD_SELECTIONS, defaultConfig)
        );

        return RedisCacheManager.builder(redisConnectionFactory)
            .cacheDefaults(defaultConfig)
            .withInitialCacheConfigurations(cacheConfigs)
            .build();
    }
}
