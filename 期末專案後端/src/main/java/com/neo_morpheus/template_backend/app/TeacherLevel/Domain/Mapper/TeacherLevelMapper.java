package com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Mapper;

import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelCreateModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelUpdateModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.Dto.TeacherLevelViewModal;
import com.neo_morpheus.template_backend.app.TeacherLevel.Domain.TeacherLevelItem;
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
public interface TeacherLevelMapper {

    @Mapping(target = "id", ignore = true)
    TeacherLevelItem toEntity(TeacherLevelCreateModal request);

    @Mapping(target = "id", ignore = true)
    void updateEntity(TeacherLevelUpdateModal request, @MappingTarget TeacherLevelItem teacherLevelItem);

    TeacherLevelViewModal toViewModal(TeacherLevelItem teacherLevelItem);
}
