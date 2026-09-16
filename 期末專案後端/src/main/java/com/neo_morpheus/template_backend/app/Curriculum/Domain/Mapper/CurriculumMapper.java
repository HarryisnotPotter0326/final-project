package com.neo_morpheus.template_backend.app.Curriculum.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Curriculum.Domain.Curriculum;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto.CurriculumCreateModal;
import com.neo_morpheus.template_backend.app.Curriculum.Domain.Dto.CurriculumUpdateModal;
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
public interface CurriculumMapper {
    Curriculum toEntity(CurriculumCreateModal request);

    @Mapping(target = "templateId", ignore = true)
    void updateEntity(CurriculumUpdateModal request, @MappingTarget Curriculum curriculum);
}
