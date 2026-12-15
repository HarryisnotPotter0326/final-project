package com.neo_morpheus.template_backend.common;

import java.time.Duration;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import reactor.core.publisher.Mono;

/**
 * 以 Redis 快取 JSON 值；Redis 故障（連線失敗或逾時）時直接改由 loader 讀資料庫，
 * 讓系統只變慢、不中斷（Q-17）。loader 本身之錯誤照常往外拋。
 */
@Component
public class ReactiveJsonCache {
    private static final Logger log = LoggerFactory.getLogger(ReactiveJsonCache.class);

    private final ReactiveStringRedisTemplate redis;
    private final ObjectMapper mapper;
    private final Duration redisTimeout;

    public ReactiveJsonCache(
        ReactiveStringRedisTemplate redis,
        ObjectMapper mapper,
        @Value("${app.cache.redis-timeout:2s}") Duration redisTimeout
    ) {
        this.redis = redis;
        this.mapper = mapper;
        this.redisTimeout = redisTimeout;
    }

    public <T> Mono<T> get(
        String key,
        TypeReference<T> type,
        Supplier<Mono<T>> loader,
        Duration ttl
    ) {
        Mono<String> cached = redis.opsForValue().get(key)
            .timeout(redisTimeout)
            .onErrorMap(RedisReadFailure::new);
        return cached
            .flatMap(json -> decode(key, json, type))
            .switchIfEmpty(Mono.defer(() -> loadAndCache(key, loader, ttl)))
            .onErrorResume(RedisReadFailure.class, e -> {
                log.warn("Redis 讀取失敗，改查資料庫：key={}，{}", key, e.getCause().toString());
                return Mono.defer(loader);
            });
    }

    public Mono<Boolean> evict(String key) {
        return redis.delete(key).map(cnt -> cnt > 0);
    }

    /** 快取內容無法解析時刪除該鍵並視為未命中。 */
    private <T> Mono<T> decode(String key, String json, TypeReference<T> type) {
        return Mono.fromCallable(() -> mapper.readValue(json, type))
            .onErrorResume(e -> quietly(redis.delete(key)).then(Mono.<T>empty()));
    }

    private <T> Mono<T> loadAndCache(String key, Supplier<Mono<T>> loader, Duration ttl) {
        return loader.get().flatMap(value ->
            quietly(
                Mono.fromCallable(() -> mapper.writeValueAsString(value))
                    .flatMap(json -> redis.opsForValue().set(key, json, ttl))
            ).thenReturn(value)
        );
    }

    /** 寫入或刪除快取失敗時只記錄，不影響回應。 */
    private Mono<Void> quietly(Mono<?> op) {
        return op.timeout(redisTimeout)
            .then()
            .onErrorResume(e -> {
                log.warn("Redis 寫入或刪除失敗，略過快取：{}", e.toString());
                return Mono.empty();
            });
    }

    private static final class RedisReadFailure extends RuntimeException {
        RedisReadFailure(Throwable cause) {
            super(cause);
        }
    }
}
