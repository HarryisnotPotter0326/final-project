package com.neo_morpheus.template_backend.app.TutorDuty.Domain.Mapper;

import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyCreateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.Dto.TutorDutyUpdateModal;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.TutorDuty;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE,
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface TutorDutyMapper {
    TutorDuty toEntity(TutorDutyCreateModal request);

    void updateEntity(TutorDutyUpdateModal request, @MappingTarget TutorDuty tutorDuty);
}
