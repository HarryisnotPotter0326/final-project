package com.neo_morpheus.template_backend.app.MasterData.Domain.Mapper;

import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataCreateModal;
import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataUpdateModal;
import com.neo_morpheus.template_backend.app.MasterData.Domain.Dto.MasterDataViewModal;
import com.neo_morpheus.template_backend.app.MasterData.Domain.MasterData;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE,
    unmappedTargetPolicy = ReportingPolicy.IGNORE
)
public interface MasterDataMapper {

    @Mapping(target = "id", ignore = true)
    MasterData toEntity(MasterDataCreateModal request);

    @Mapping(target = "id", ignore = true)
    void updateEntity(MasterDataUpdateModal request, @MappingTarget MasterData masterData);

    MasterDataViewModal toViewModal(MasterData masterData);
}
