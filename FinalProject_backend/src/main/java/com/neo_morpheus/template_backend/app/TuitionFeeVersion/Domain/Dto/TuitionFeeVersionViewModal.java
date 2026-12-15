package com.neo_morpheus.template_backend.app.TuitionFeeVersion.Domain.Dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Schema(description = "學費版本資料")
public record TuitionFeeVersionViewModal(
    UUID id,
    String name,
    LocalDate effectiveDate,
    String comment,
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {}
