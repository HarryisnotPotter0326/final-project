package com.neo_morpheus.template_backend.app.Permission.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionCreateModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionUpdateModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Dto.PermissionViewModal;
import com.neo_morpheus.template_backend.app.Permission.Domain.Permission;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE,
    unmappedTargetPolicy = ReportingPolicy.IGNORE
)
public interface PermissionMapper {

    Permission toEntity(PermissionCreateModal request);

    void updateEntity(PermissionUpdateModal request, @MappingTarget Permission permission);

    PermissionViewModal toViewModal(Permission permission);
}
