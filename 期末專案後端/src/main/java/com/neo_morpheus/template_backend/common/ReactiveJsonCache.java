package com.neo_morpheus.template_backend.common;

import java.time.Duration;
import java.util.function.Supplier;

import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import reactor.core.publisher.Mono;

@Component
public class ReactiveJsonCache {
    private final ReactiveStringRedisTemplate redis;
    private final ObjectMapper mapper;

    public ReactiveJsonCache(ReactiveStringRedisTemplate redis, ObjectMapper mapper) {
        this.redis = redis;
        this.mapper = mapper;
    }

    public <T> Mono<T> get(
        String key,
        TypeReference<T> type,
        Supplier<Mono<T>> loader,
        Duration ttl
    ) {
        return redis.opsForValue().get(key)
            .flatMap(json ->
                Mono.fromCallable(() -> mapper.readValue(json, type))
                    .map(v -> (T) v)
            )
            .onErrorResume(e ->
                redis.delete(key).then(Mono.<T>empty()) 
            )
            .switchIfEmpty(
                loader.get().flatMap(v ->
                    Mono.fromCallable(() -> mapper.writeValueAsString(v))
                        .flatMap(s -> redis.opsForValue().set(key, s, ttl).thenReturn(v))
                )
            );
    }

    public Mono<Boolean> evict(String key) {
        return redis.delete(key).map(cnt -> cnt > 0);
    }
}
