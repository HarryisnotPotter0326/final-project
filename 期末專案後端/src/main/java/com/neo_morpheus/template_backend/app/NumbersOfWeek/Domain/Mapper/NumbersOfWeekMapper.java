package com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Mapper;

import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekCreateModal;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekUpdateModal;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekViewModal;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.NumbersOfWeek;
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
public interface NumbersOfWeekMapper {

    @Mapping(target = "id", ignore = true)
    NumbersOfWeek toEntity(NumbersOfWeekCreateModal request);

    @Mapping(target = "id", ignore = true)
    void updateEntity(NumbersOfWeekUpdateModal request, @MappingTarget NumbersOfWeek numbersOfWeek);

    NumbersOfWeekViewModal toViewModal(NumbersOfWeek numbersOfWeek);
}
