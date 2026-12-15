package com.neo_morpheus.template_backend.app.Course.Domain.Mapper;

import com.neo_morpheus.template_backend.app.Course.Domain.Course;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseCreateModal;
import com.neo_morpheus.template_backend.app.Course.Domain.Dto.CourseUpdateModal;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE,
    nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface CourseMapper {
    Course toEntity(CourseCreateModal request);

    void updateEntity(CourseUpdateModal request, @MappingTarget Course course);
}
