package com.neo_morpheus.template_backend.app.Template.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateCreateModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateUpdateModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Dto.TemplateViewModal;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE,
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface TemplateMapper {
    Template toEntity(TemplateCreateModal request);

    void updateEntity(TemplateUpdateModal request, @MappingTarget Template template);

    TemplateViewModal toViewModal(Template template);
}
