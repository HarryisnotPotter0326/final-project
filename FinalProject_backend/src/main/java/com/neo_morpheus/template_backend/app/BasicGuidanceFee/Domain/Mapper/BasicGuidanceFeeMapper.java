package com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Mapper;

import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.BasicGuidanceFee;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeCreateModal;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeUpdateModal;
import com.neo_morpheus.template_backend.app.BasicGuidanceFee.Domain.Dto.BasicGuidanceFeeViewModal;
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
public interface BasicGuidanceFeeMapper {

    @Mapping(target = "id", ignore = true)
    BasicGuidanceFee toEntity(BasicGuidanceFeeCreateModal request);

    @Mapping(target = "id", ignore = true)
    void updateEntity(BasicGuidanceFeeUpdateModal request, @MappingTarget BasicGuidanceFee basicGuidanceFee);

    BasicGuidanceFeeViewModal toViewModal(BasicGuidanceFee basicGuidanceFee);
}
