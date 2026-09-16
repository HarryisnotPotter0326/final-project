package com.neo_morpheus.template_backend.app.Subject.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectCreateModal;
import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectUpdateModal;
import com.neo_morpheus.template_backend.app.Subject.Domain.Dto.SubjectViewModal;
import com.neo_morpheus.template_backend.app.Subject.Domain.Subject;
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
public interface SubjectMapper {

    @Mapping(target = "id", ignore = true)
    Subject toEntity(SubjectCreateModal request);

    @Mapping(target = "id", ignore = true)
    void updateEntity(SubjectUpdateModal request, @MappingTarget Subject subject);

    SubjectViewModal toViewModal(Subject subject);
}
