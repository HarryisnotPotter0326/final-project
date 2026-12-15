package com.neo_morpheus.template_backend.common;

import com.neo_morpheus.template_backend.utils.SecurityContextUtil;
import jakarta.persistence.Column;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Id;
import jakarta.persistence.Query;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.support.JpaEntityInformation;
import org.springframework.data.jpa.repository.support.SimpleJpaRepository;
import org.springframework.transaction.annotation.Transactional;

public class BaseRepositoryImpl<T, ID extends Serializable> extends SimpleJpaRepository<T, ID> {

    private final EntityManager entityManager;
    private final JpaEntityInformation<T, ?> entityInformation;

    public BaseRepositoryImpl(JpaEntityInformation<T, ?> entityInformation, EntityManager entityManager) {
        super(entityInformation, entityManager);
        this.entityManager = entityManager;
        this.entityInformation = entityInformation;
    }

    @Override
    @Transactional
    public void delete(T entity) {
        markDeletedIfSupported(entity);
        super.delete(entity);
    }

    @Override
    @Transactional
    public void deleteById(ID id) {
        if (isSoftDeletable()) {
            softDeleteByIds(List.of(id));
            return;
        }
        super.deleteById(id);
    }

    @Override
    @Transactional
    public void deleteAll(Iterable<? extends T> entities) {
        if (isSoftDeletable()) {
            softDeleteByIds(extractIds(entities));
            return;
        }
        super.deleteAll(entities);
    }

    @Override
    @Transactional
    public void deleteAll() {
        if (isSoftDeletable()) {
            softDeleteAllRows();
            return;
        }
        super.deleteAll();
    }

    @Override
    @Transactional
    public void deleteAllById(Iterable<? extends ID> ids) {
        if (isSoftDeletable()) {
            softDeleteByIds(toIdList(ids));
            return;
        }
        super.deleteAllById(ids);
    }

    @Override
    @Transactional
    public void deleteAllInBatch(Iterable<T> entities) {
        if (isSoftDeletable()) {
            softDeleteByIds(extractIds(entities));
            return;
        }
        super.deleteAllInBatch(entities);
    }

    @Override
    @Transactional
    public void deleteAllByIdInBatch(Iterable<ID> ids) {
        if (isSoftDeletable()) {
            softDeleteByIds(toIdList(ids));
            return;
        }
        super.deleteAllByIdInBatch(ids);
    }

    @Override
    @Transactional
    public void deleteAllInBatch() {
        if (isSoftDeletable()) {
            softDeleteAllRows();
            return;
        }
        super.deleteAllInBatch();
    }

    private void markDeletedIfSupported(T entity) {
        if (!(entity instanceof BaseEntity baseEntity)) {
            return;
        }
        baseEntity.markDeleted(SecurityContextUtil.getUserId());
        entityManager.merge(entity);
        entityManager.flush();
    }

    private boolean isSoftDeletable() {
        return BaseEntity.class.isAssignableFrom(entityInformation.getJavaType());
    }

    private List<ID> extractIds(Iterable<? extends T> entities) {
        List<ID> ids = new ArrayList<>();
        for (T entity : entities) {
            @SuppressWarnings("unchecked")
            ID id = (ID) entityInformation.getRequiredId(entity);
            ids.add(id);
        }
        return ids;
    }

    private List<ID> toIdList(Iterable<? extends ID> ids) {
        List<ID> idList = new ArrayList<>();
        for (ID id : ids) {
            idList.add(id);
        }
        return idList;
    }

    private void softDeleteByIds(List<ID> ids) {
        if (ids.isEmpty()) {
            return;
        }
        String tableName = resolveTableName();
        String idColumn = resolveIdColumnName();
        UUID userId = SecurityContextUtil.getUserId();

        Query query = entityManager.createNativeQuery(
            "UPDATE " + tableName
                + " SET is_deleted = true, deleted_at = :deletedAt, deleted_by = :deletedBy"
                + " WHERE is_deleted = false AND " + idColumn + " IN (:ids)"
        );
        query.setParameter("deletedAt", LocalDateTime.now());
        query.setParameter("deletedBy", userId);
        query.setParameter("ids", ids);
        query.executeUpdate();
    }

    private void softDeleteAllRows() {
        String tableName = resolveTableName();
        UUID userId = SecurityContextUtil.getUserId();

        Query query = entityManager.createNativeQuery(
            "UPDATE " + tableName
                + " SET is_deleted = true, deleted_at = :deletedAt, deleted_by = :deletedBy"
                + " WHERE is_deleted = false"
        );
        query.setParameter("deletedAt", LocalDateTime.now());
        query.setParameter("deletedBy", userId);
        query.executeUpdate();
    }

    private String resolveTableName() {
        Class<?> entityType = entityInformation.getJavaType();
        Table table = entityType.getAnnotation(Table.class);
        if (table != null && table.name() != null && !table.name().isBlank()) {
            return table.name();
        }
        return entityType.getSimpleName();
    }

    private String resolveIdColumnName() {
        Class<?> type = entityInformation.getJavaType();
        while (type != null && type != Object.class) {
            var fields = type.getDeclaredFields();
            for (var field : fields) {
                if (field.getAnnotation(Id.class) == null) {
                    continue;
                }
                Column column = field.getAnnotation(Column.class);
                if (column != null && column.name() != null && !column.name().isBlank()) {
                    return column.name();
                }
                return field.getName();
            }
            type = type.getSuperclass();
        }
        return "id";
    }
}
