package com.neo_morpheus.template_backend.app.Student.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentCreateModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentUpdateModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Dto.StudentViewModal;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE,
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface StudentMapper {
    Student toEntity(StudentCreateModal createModal);

    void updateEntity(StudentUpdateModal updateModal, @MappingTarget Student student);

    StudentViewModal toViewModal(Student student);
}
