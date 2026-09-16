package com.neo_morpheus.template_backend.app.Bill;

import com.neo_morpheus.template_backend.common.AuditorContext;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class BillAutoAddScheduler {

    private static final Logger log = LoggerFactory.getLogger(BillAutoAddScheduler.class);
    private static final UUID SYSTEM_USER_ID = UUID.fromString("a295b438-165a-4723-bf8d-41bc78cca31a");

    private final BillService billService;
    private final AuditorContext auditorContext;

    public BillAutoAddScheduler(BillService billService, AuditorContext auditorContext) {
        this.billService = billService;
        this.auditorContext = auditorContext;
    }

    @Scheduled(cron = "${app.bill-auto-add.schedule-cron:0 0 22 * * *}")
    public void runDaily() {
        auditorContext.runAs(SYSTEM_USER_ID, () -> {
            BillService.AutoBillRunResult result = billService.triggerAutoAddBills();
            log.info(
                "Auto bill creation finished. enabled={}, created={}, skipped={}",
                result.enabled(),
                result.createdCount(),
                result.skippedCount()
            );
        });
    }
}
