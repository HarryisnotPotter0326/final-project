package com.neo_morpheus.template_backend.app.NumbersOfWeek;

import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.NumbersOfWeek;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface NumbersOfWeekRepository extends JpaRepository<NumbersOfWeek, UUID>, JpaSpecificationExecutor<NumbersOfWeek> {

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(n.id, n.name) from NumbersOfWeek n")
    List<SelectionView> findSelections();

    @Query("select n from NumbersOfWeek n order by n.createdAt asc")
    List<NumbersOfWeek> findAllOrderByCreatedAtAsc();
}
