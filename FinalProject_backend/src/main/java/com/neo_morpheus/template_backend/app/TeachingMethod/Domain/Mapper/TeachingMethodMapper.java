package com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Mapper;

import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodCreateModal;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodUpdateModal;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.Dto.TeachingMethodViewModal;
import com.neo_morpheus.template_backend.app.TeachingMethod.Domain.TeachingMethod;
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
public interface TeachingMethodMapper {

    @Mapping(target = "id", ignore = true)
    TeachingMethod toEntity(TeachingMethodCreateModal request);

    @Mapping(target = "id", ignore = true)
    void updateEntity(TeachingMethodUpdateModal request, @MappingTarget TeachingMethod teachingMethod);

    TeachingMethodViewModal toViewModal(TeachingMethod teachingMethod);
}
