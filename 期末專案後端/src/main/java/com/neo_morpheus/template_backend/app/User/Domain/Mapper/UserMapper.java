package com.neo_morpheus.template_backend.app.User.Domain.Mapper;

import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserCreateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserUpdateModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserListViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Dto.UserViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserCurrentRoleViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserDeptIdsViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.Relation.Dto.UserRoleIdsViewModal;
import com.neo_morpheus.template_backend.app.User.Domain.User;
import java.util.List;
import java.util.UUID;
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
public interface UserMapper {

    @Mapping(target = "deptIds", ignore = true)
    User toEntity(UserCreateModal request);

    @Mapping(target = "deptIds", ignore = true)
    void updateEntity(UserUpdateModal request, @MappingTarget User user);

    UserViewModal toViewModal(User user);

    UserListViewModal toListViewModal(User user, String roleName, List<String> deptNameList);

    default UserCurrentRoleViewModal toCurrentRoleViewModal(UUID roleId) {
        return new UserCurrentRoleViewModal(roleId);
    }

    default UserRoleIdsViewModal toUserRoleIdsViewModal(List<UUID> roleIds) {
        return new UserRoleIdsViewModal(roleIds);
    }

    default UserDeptIdsViewModal toUserDeptIdsViewModal(List<UUID> deptIds) {
        return new UserDeptIdsViewModal(deptIds);
    }
}
