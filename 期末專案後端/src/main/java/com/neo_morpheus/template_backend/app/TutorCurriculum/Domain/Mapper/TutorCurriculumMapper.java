package com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Mapper;

import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto.TutorCurriculumCreateModal;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.Dto.TutorCurriculumUpdateModal;
import com.neo_morpheus.template_backend.app.TutorCurriculum.Domain.TutorCurriculum;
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
public interface TutorCurriculumMapper {
    TutorCurriculum toEntity(TutorCurriculumCreateModal request);

    @Mapping(target = "templateId", ignore = true)
    void updateEntity(TutorCurriculumUpdateModal request, @MappingTarget TutorCurriculum tutorCurriculum);
}
