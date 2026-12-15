package com.neo_morpheus.template_backend.app.TutorDuty;

import com.neo_morpheus.template_backend.app.TutorDuty.Domain.TutorDutyAttend;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TutorDutyAttendRepository extends JpaRepository<TutorDutyAttend, UUID> {
    List<TutorDutyAttend> findByTutorDutyId(UUID tutorDutyId);
}
