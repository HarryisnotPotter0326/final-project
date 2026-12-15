package com.neo_morpheus.template_backend.app.User;

import com.neo_morpheus.template_backend.app.User.Domain.User;
import com.neo_morpheus.template_backend.common.SelectionView;
import com.neo_morpheus.template_backend.domain.UserStatus;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface UserRepository extends JpaRepository<User, UUID>, JpaSpecificationExecutor<User> {

    Optional<User> findByAccount(String account);

    boolean existsByAccount(String account);

    Optional<User> findByEmail(String email);

    @Query("select new com.neo_morpheus.template_backend.common.SelectionView(u.id, u.name) from User u where u.status = :status")
    List<SelectionView> findSelections(UserStatus status);
}
