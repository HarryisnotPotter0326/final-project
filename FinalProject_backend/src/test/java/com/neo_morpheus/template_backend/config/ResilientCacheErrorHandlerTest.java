package com.neo_morpheus.template_backend.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.cache.concurrent.ConcurrentMapCache;
import org.springframework.data.redis.RedisConnectionFailureException;

/** Q-17：主檔快取讀寫失敗時改查資料庫；清除失敗時仍拋出，避免留下過期快取。 */
class ResilientCacheErrorHandlerTest {
    private final ResilientCacheErrorHandler handler = new ResilientCacheErrorHandler();
    private final ConcurrentMapCache cache = new ConcurrentMapCache("grade:selections");
    private final RuntimeException down = new RedisConnectionFailureException("down");

    @Test
    void getAndPutErrorsAreSwallowed() {
        assertThatCode(() -> handler.handleCacheGetError(down, cache, "k")).doesNotThrowAnyException();
        assertThatCode(() -> handler.handleCachePutError(down, cache, "k", "v")).doesNotThrowAnyException();
    }

    @Test
    void evictAndClearErrorsAreRethrown() {
        assertThatThrownBy(() -> handler.handleCacheEvictError(down, cache, "k")).isSameAs(down);
        assertThatThrownBy(() -> handler.handleCacheClearError(down, cache)).isSameAs(down);
    }

    @Test
    void redisCacheConfigUsesThisHandler() {
        assertThat(new RedisCacheConfig().errorHandler()).isInstanceOf(ResilientCacheErrorHandler.class);
    }
}
