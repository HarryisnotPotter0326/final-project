package com.neo_morpheus.template_backend.app.RaiseRule.Domain.Mapper;

import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleCreateModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleUpdateModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleViewModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.RaiseRule;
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
public interface RaiseRuleMapper {

    @Mapping(target = "id", ignore = true)
    RaiseRule toEntity(RaiseRuleCreateModal request);

    @Mapping(target = "id", ignore = true)
    void updateEntity(RaiseRuleUpdateModal request, @MappingTarget RaiseRule raiseRule);

    RaiseRuleViewModal toViewModal(RaiseRule raiseRule);
}
