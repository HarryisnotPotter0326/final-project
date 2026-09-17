package com.neo_morpheus.template_backend.app.Grade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeViewModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Mapper.GradeMapper;
import com.neo_morpheus.template_backend.common.CacheNames;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import com.neo_morpheus.template_backend.config.RedisCacheConfig;
import java.util.ArrayList;
import java.util.UUID;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.data.redis.cache.RedisCache;
import org.springframework.data.redis.connection.RedisConnectionFactory;

class GradeCacheTest {
    @ParameterizedTest
    @ValueSource(ints = {0, 1, 3})
    void orderedGradesSurviveCacheRoundTrip(int count) {
        GradeRepository repository = mock(GradeRepository.class);
        GradeMapper mapper = mock(GradeMapper.class);
        GradeService service = new GradeService(repository, mapper, mock(UuidRetryExecutor.class));
        var entities = new ArrayList<Grade>();
        var expected = new ArrayList<GradeViewModal>();
        for (int i = 1; i <= count; i++) {
            Grade grade = new Grade();
            GradeViewModal view = new GradeViewModal(UUID.randomUUID(), "年級" + i, null, i);
            entities.add(grade);
            expected.add(view);
            when(mapper.toViewModal(grade)).thenReturn(view);
        }
        when(repository.findAllByOrderBySortOrderAsc()).thenReturn(entities);
        var manager = new RedisCacheConfig().cacheManager(
            mock(RedisConnectionFactory.class), 360, "test", "v2");
        RedisCache cache = (RedisCache) manager.getCache(CacheNames.GRADE_ORDERED_LIST);
        var serializer = cache.getCacheConfiguration().getValueSerializationPair();

        Object restored = serializer.read(serializer.write(service.listOrdered()));

        assertEquals(expected, restored);
    }
}
