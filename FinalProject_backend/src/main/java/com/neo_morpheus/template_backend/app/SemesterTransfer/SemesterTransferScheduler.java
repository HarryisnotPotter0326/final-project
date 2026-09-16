package com.neo_morpheus.template_backend.app.SemesterTransfer;

import com.neo_morpheus.template_backend.app.SemesterTransfer.Domain.Dto.SemesterTransferTriggerViewModal;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class SemesterTransferScheduler {

    private static final Logger log = LoggerFactory.getLogger(SemesterTransferScheduler.class);

    private final SemesterTransferService semesterTransferService;

    public SemesterTransferScheduler(SemesterTransferService semesterTransferService) {
        this.semesterTransferService = semesterTransferService;
    }

    @Scheduled(cron = "${app.semester-transfer.schedule-cron:0 * * * * *}")
    public void triggerIfDue() {
        Optional<SemesterTransferTriggerViewModal> result = semesterTransferService.triggerAutomaticallyIfDue();
        result.ifPresent(view -> log.info(
            "Semester transfer triggered automatically. year={}, count={}",
            view.transferYear(),
            view.transferredStudentCount()
        ));
    }
}
