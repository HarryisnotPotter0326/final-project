package com.neo_morpheus.template_backend.app.School.Domain.Mapper;

import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolCreateModal;
import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolUpdateModal;
import com.neo_morpheus.template_backend.app.School.Domain.Dto.SchoolViewModal;
import com.neo_morpheus.template_backend.app.School.Domain.School;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE,
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface SchoolMapper {
    School toEntity(SchoolCreateModal createModal);

    void updateEntity(SchoolUpdateModal updateModal, @MappingTarget School school);

    SchoolViewModal toViewModal(School school);
}
