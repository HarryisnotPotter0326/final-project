package com.neo_morpheus.template_backend.app.Role.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleCreateModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleUpdateModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Dto.RoleViewModal;
import com.neo_morpheus.template_backend.app.Role.Domain.Role;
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
public interface RoleMapper {

    @Mapping(target = "group.id", source = "groupId")
    Role toEntity(RoleCreateModal request);

    @Mapping(target = "group.id", source = "groupId")
    void updateEntity(RoleUpdateModal request, @MappingTarget Role role);

    @Mapping(target = "groupId", source = "group.id")
    @Mapping(target = "groupName", source = "group.name")
    RoleViewModal toViewModal(Role role);
}
