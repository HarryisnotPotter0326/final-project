package com.neo_morpheus.template_backend.app.Grade.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeCreateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeUpdateModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Dto.GradeViewModal;
import com.neo_morpheus.template_backend.app.Grade.Domain.Grade;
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
public interface GradeMapper {

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "sortOrder", source = "order")
    Grade toEntity(GradeCreateModal request);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "sortOrder", source = "order")
    void updateEntity(GradeUpdateModal request, @MappingTarget Grade grade);

    @Mapping(target = "order", source = "sortOrder")
    GradeViewModal toViewModal(Grade grade);
}
