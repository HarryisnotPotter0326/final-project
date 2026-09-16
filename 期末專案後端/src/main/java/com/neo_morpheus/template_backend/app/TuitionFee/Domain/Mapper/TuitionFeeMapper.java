package com.neo_morpheus.template_backend.app.TuitionFee.Domain.Mapper;

import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeCreateModal;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeUpdateModal;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.Dto.TuitionFeeViewModal;
import com.neo_morpheus.template_backend.app.TuitionFee.Domain.TuitionFee;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE,
    unmappedTargetPolicy = ReportingPolicy.IGNORE
)
public interface TuitionFeeMapper {

    TuitionFee toEntity(TuitionFeeCreateModal request);

    void updateEntity(TuitionFeeUpdateModal request, @MappingTarget TuitionFee tuitionFee);

    TuitionFeeViewModal toViewModal(TuitionFee tuitionFee);
}
