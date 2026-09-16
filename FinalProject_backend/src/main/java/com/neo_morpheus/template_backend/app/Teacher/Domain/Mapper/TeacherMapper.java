package com.neo_morpheus.template_backend.app.Teacher.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherCreateModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherSearchModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherUpdateModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Dto.TeacherViewModel;
import com.neo_morpheus.template_backend.app.Teacher.Domain.Teacher;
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
public interface TeacherMapper {

    @Mapping(target = "id", ignore = true)
    Teacher toEntity(TeacherCreateModel request);

    @Mapping(target = "id", ignore = true)
    void updateEntity(TeacherUpdateModel request, @MappingTarget Teacher teacher);

    default TeacherSearchModel toSearchModel(Teacher teacher, String teacherLevelName) {
        return new TeacherSearchModel(
            teacher.getId(),
            teacher.getName(),
            teacherLevelName,
            teacher.getNationalId(),
            teacher.getBankCode(),
            teacher.getBankAccount(),
            teacher.getPhone(),
            teacher.getHireDate(),
            teacher.getTrainingDate(),
            teacher.getEmail(),
            teacher.getComment()
        );
    }

    default TeacherViewModel toViewModel(Teacher teacher, String teacherLevelName) {
        return new TeacherViewModel(
            teacher.getId(),
            teacher.getName(),
            teacherLevelName,
            teacher.getNationalId(),
            teacher.getBankCode(),
            teacher.getBankAccount(),
            teacher.getPhone(),
            teacher.getContactAddress(),
            teacher.getHireDate(),
            teacher.getTrainingDate(),
            teacher.getEmail(),
            teacher.getMealFee(),
            teacher.getComment()
        );
    }
}
