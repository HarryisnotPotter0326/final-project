package com.neo_morpheus.template_backend.app.Group.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Group.Domain.Group;
import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupCreateModal;
import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupUpdateModal;
import com.neo_morpheus.template_backend.app.Group.Domain.Dto.GroupViewModal;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE,
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface GroupMapper {
    Group toEntity(GroupCreateModal createModal);

    void updateEntity(GroupUpdateModal updateModal, @MappingTarget Group group);

    GroupViewModal toViewModal(Group group);
}
