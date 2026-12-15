package com.neo_morpheus.template_backend.app.MasterData;

import com.neo_morpheus.template_backend.app.MasterData.Domain.MasterData;
import com.neo_morpheus.template_backend.common.SelectionView;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface MasterDataRepository extends JpaRepository<MasterData, UUID>, JpaSpecificationExecutor<MasterData> {
    boolean existsByName(String name);

    Optional<MasterData> findByName(String name);

    boolean existsByNameAndIdNot(String name, UUID id);

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(m.id, m.name) from MasterData m")
    List<SelectionView> findSelections();
}
