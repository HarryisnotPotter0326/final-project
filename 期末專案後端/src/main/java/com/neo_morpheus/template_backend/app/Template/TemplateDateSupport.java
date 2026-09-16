package com.neo_morpheus.template_backend.app.Template;

import java.time.LocalDate;

public final class TemplateDateSupport {

    private TemplateDateSupport() {
    }

    public static boolean overlaps(LocalDate startA, LocalDate endA, LocalDate startB, LocalDate endB) {
        return !startA.isAfter(endB) && !startB.isAfter(endA);
    }

    public static boolean overlapsDateRange(
        LocalDate templateStart,
        LocalDate templateEnd,
        LocalDate startDate,
        LocalDate endDate
    ) {
        return overlaps(templateStart, templateEnd, startDate, endDate);
    }

    public static boolean contains(LocalDate startDate, LocalDate endDate, LocalDate date) {
        return !date.isBefore(startDate) && !date.isAfter(endDate);
    }
}
