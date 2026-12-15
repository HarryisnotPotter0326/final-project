package com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Mapper;

import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionCreateModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionUpdateModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto.TuitionFeeVersionViewModal;
import com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.TuitionFeeVersion;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE,
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface TuitionFeeVersionMapper {

    @Mapping(target = "id", ignore = true)
    TuitionFeeVersion toEntity(TuitionFeeVersionCreateModal request);

    void updateEntity(TuitionFeeVersionUpdateModal request, @MappingTarget TuitionFeeVersion version);

    TuitionFeeVersionViewModal toViewModal(TuitionFeeVersion version);
}
