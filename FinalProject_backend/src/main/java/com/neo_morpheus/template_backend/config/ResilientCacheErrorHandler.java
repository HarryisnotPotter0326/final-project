package com.neo_morpheus.template_backend.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.interceptor.CacheErrorHandler;

/**
 * 主檔快取（@Cacheable）之錯誤處理（Q-17）：
 * 讀取或寫入 Redis 失敗時只記錄，視為未命中而改查資料庫，讓 Redis 故障時系統只變慢、不中斷；
 * 清除快取失敗時仍拋出，使修改主檔之請求失敗，避免 Redis 恢復後留下過期之快取。
 */
public class ResilientCacheErrorHandler implements CacheErrorHandler {
    private static final Logger log = LoggerFactory.getLogger(ResilientCacheErrorHandler.class);

    @Override
    public void handleCacheGetError(RuntimeException exception, Cache cache, Object key) {
        log.warn("快取讀取失敗，改查資料庫：cache={}，key={}，{}", cache.getName(), key, exception.toString());
    }

    @Override
    public void handleCachePutError(RuntimeException exception, Cache cache, Object key, Object value) {
        log.warn("快取寫入失敗，略過：cache={}，key={}，{}", cache.getName(), key, exception.toString());
    }

    @Override
    public void handleCacheEvictError(RuntimeException exception, Cache cache, Object key) {
        throw exception;
    }

    @Override
    public void handleCacheClearError(RuntimeException exception, Cache cache) {
        throw exception;
    }
}
