package com.neo_morpheus.template_backend.app.Dept.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Dept.Domain.Dept;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptCreateModal;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptUpdateModal;
import com.neo_morpheus.template_backend.app.Dept.Domain.Dto.DeptViewModal;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE,
    unmappedTargetPolicy = ReportingPolicy.IGNORE
)
public interface DeptMapper {

    Dept toEntity(DeptCreateModal request);

    void updateEntity(DeptUpdateModal request, @MappingTarget Dept dept);

    DeptViewModal toViewModal(Dept dept);
}
