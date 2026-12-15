package com.neo_morpheus.template_backend.utils;

import jakarta.persistence.criteria.From;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Path;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

public class SpecUtils {

    public static <T> Specification<T> like(String field, String value) {
        return (root, query, cb) -> {
            if (!StringUtils.hasText(value)) {
                return null;
            }
            return cb.like(root.get(field), "%" + value + "%");
        };
    }

    public static <T> Specification<T> likeNested(String path, String value) {
        return (root, query, cb) -> {
            if (!StringUtils.hasText(value)) {
                return null;
            }

            String[] parts = path.split("\\.");
            if (parts.length == 1) {
                return cb.like(root.get(path), "%" + value + "%");
            }

            From<?, ?> from = root;
            for (int i = 0; i < parts.length - 1; i++) {
                from = from.join(parts[i], JoinType.LEFT);
            }

            query.distinct(true);
            return cb.like(from.get(parts[parts.length - 1]), "%" + value + "%");
        };
    }

    public static <T> Specification<T> equal(String field, Object value) {
        return (root, query, cb) -> {
            if (value instanceof String str && !StringUtils.hasText(str)) {
                return null;
            }
            return value != null ? cb.equal(root.get(field), value) : null;
        };
    }

    public static <T> Specification<T> greaterThanOrEqualTo(String field, LocalDateTime value) {
        return (root, query, cb) -> 
            value != null ? cb.greaterThanOrEqualTo(root.get(field), value) : null;
    }

    public static <T> Specification<T> lessThanOrEqualTo(String field, LocalDateTime value) {
        return (root, query, cb) ->
            value != null ? cb.lessThanOrEqualTo(root.get(field), value) : null;
    }

    public static <T> Specification<T> betweenInclusive(String field, LocalDateTime from, LocalDateTime to) {
        return (root, query, cb) -> {
            if (from == null && to == null) {
                return null;
            }
            if (from != null && to != null) {
                return cb.between(root.get(field), from, to);
            }
            if (from != null) {
                return cb.greaterThanOrEqualTo(root.get(field), from);
            }
            return cb.lessThanOrEqualTo(root.get(field), to);
        };
    }

    public static <T> Specification<T> integerLessThan(String field, Integer threshold) {
        return (root, query, cb) -> threshold == null ? null : cb.lt(root.get(field), threshold);
    }

    public static <T> Specification<T> decimalLessThan(String field, BigDecimal threshold) {
        return (root, query, cb) -> {
            if (threshold == null) {
                return null;
            }
            return cb.lt(root.get(field).as(BigDecimal.class), threshold);
        };
    }

    public static <T> Specification<T> in(String field, Collection<?> values) {
        return (root, query, cb) -> {
            if (values == null) {
                return null;
            }
            if (values.isEmpty()) {
                return cb.disjunction();
            }

            String[] parts = field.split("\\.");
            if (parts.length == 1) {
                return root.get(field).in(values);
            }

            From<?, ?> from = root;
            for (int i = 0; i < parts.length - 1; i++) {
                from = from.join(parts[i], JoinType.LEFT);
            }

            query.distinct(true);
            return from.get(parts[parts.length - 1]).in(values);
        };
    }

    public static <T> Specification<T> equalNested(String path, Object value) {
        return (root, query, cb) -> {
            if (value instanceof String str && !StringUtils.hasText(str)) {
                return null;
            }
            if (value == null) {
                return null;
            }

            String[] parts = path.split("\\.");
            if (parts.length == 1) {
                return cb.equal(root.get(path), value);
            }

            From<?, ?> from = root;
            for (int i = 0; i < parts.length - 1; i++) {
                from = from.join(parts[i], JoinType.LEFT);
            }

            query.distinct(true);
            Path<?> field = from.get(parts[parts.length - 1]);
            return cb.equal(field, value);
        };
    }
}
