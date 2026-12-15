package com.neo_morpheus.template_backend.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.data.redis.core.ReactiveValueOperations;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import reactor.core.publisher.Mono;

/** Q-17：Redis 故障時權限快取改查資料庫，系統只變慢、不中斷。 */
class ReactiveJsonCacheTest {
    private static final TypeReference<List<String>> TYPE = new TypeReference<>() {};
    private static final Duration TTL = Duration.ofHours(1);

    private ReactiveStringRedisTemplate redis;
    private ReactiveValueOperations<String, String> ops;
    private ReactiveJsonCache cache;
    private final AtomicInteger dbCalls = new AtomicInteger();

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        redis = mock(ReactiveStringRedisTemplate.class);
        ops = mock(ReactiveValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        cache = new ReactiveJsonCache(redis, new ObjectMapper(), Duration.ofMillis(200));
    }

    private Mono<List<String>> fromDb() {
        return Mono.fromCallable(() -> {
            dbCalls.incrementAndGet();
            return List.of("STUDENT:READ");
        });
    }

    @Test
    void cacheHitDoesNotQueryDatabase() {
        when(ops.get("k")).thenReturn(Mono.just("[\"BILL:READ\"]"));

        assertThat(cache.get("k", TYPE, this::fromDb, TTL).block()).containsExactly("BILL:READ");
        assertThat(dbCalls).hasValue(0);
    }

    @Test
    void cacheMissLoadsFromDatabaseAndWritesBack() {
        when(ops.get("k")).thenReturn(Mono.empty());
        when(ops.set(eq("k"), anyString(), eq(TTL))).thenReturn(Mono.just(true));

        assertThat(cache.get("k", TYPE, this::fromDb, TTL).block()).containsExactly("STUDENT:READ");
        assertThat(dbCalls).hasValue(1);
        verify(ops).set("k", "[\"STUDENT:READ\"]", TTL);
    }

    @Test
    void redisDownFallsBackToDatabaseWithoutWritingBack() {
        when(ops.get("k")).thenReturn(Mono.error(new RedisConnectionFailureException("down")));

        assertThat(cache.get("k", TYPE, this::fromDb, TTL).block()).containsExactly("STUDENT:READ");
        assertThat(dbCalls).hasValue(1);
        verify(ops, never()).set(anyString(), anyString(), any(Duration.class));
    }

    @Test
    void redisHangingTimesOutAndFallsBackToDatabase() {
        when(ops.get("k")).thenReturn(Mono.never());

        long start = System.nanoTime();
        assertThat(cache.get("k", TYPE, this::fromDb, TTL).block(Duration.ofSeconds(5)))
            .containsExactly("STUDENT:READ");
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(2));
        assertThat(dbCalls).hasValue(1);
    }

    @Test
    void writeBackFailureStillReturnsDatabaseValue() {
        when(ops.get("k")).thenReturn(Mono.empty());
        when(ops.set(eq("k"), anyString(), eq(TTL)))
            .thenReturn(Mono.error(new RedisConnectionFailureException("down")));

        assertThat(cache.get("k", TYPE, this::fromDb, TTL).block()).containsExactly("STUDENT:READ");
    }

    @Test
    void corruptCacheEntryIsDeletedAndReloaded() {
        when(ops.get("k")).thenReturn(Mono.just("not-json"));
        when(redis.delete("k")).thenReturn(Mono.just(1L));
        when(ops.set(eq("k"), anyString(), eq(TTL))).thenReturn(Mono.just(true));

        assertThat(cache.get("k", TYPE, this::fromDb, TTL).block()).containsExactly("STUDENT:READ");
        verify(redis).delete("k");
        assertThat(dbCalls).hasValue(1);
    }

    @Test
    void databaseErrorIsNotSwallowed() {
        when(ops.get("k")).thenReturn(Mono.error(new RedisConnectionFailureException("down")));

        assertThatThrownBy(() -> cache.get(
            "k", TYPE, () -> Mono.<List<String>>error(new IllegalStateException("db down")), TTL
        ).block()).isInstanceOf(IllegalStateException.class).hasMessage("db down");
    }
}
