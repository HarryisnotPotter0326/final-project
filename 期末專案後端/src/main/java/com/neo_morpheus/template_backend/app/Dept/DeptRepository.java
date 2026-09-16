package com.neo_morpheus.template_backend.app.Dept;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.neo_morpheus.template_backend.app.Dept.Domain.Dept;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.domain.Status;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface DeptRepository extends JpaRepository<Dept, UUID>, JpaSpecificationExecutor<Dept> {
    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(d.id, d.name) from Dept d where d.status = :status")
    List<SelectionView> findSelections(Status status);
}
