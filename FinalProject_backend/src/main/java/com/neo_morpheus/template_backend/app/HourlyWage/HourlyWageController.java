package com.neo_morpheus.template_backend.app.HourlyWage;

import com.neo_morpheus.template_backend.app.HourlyWage.Domain.Dto.HourlyWageCalculateModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Hourly Wage", description = "老師時薪計算 API")
@RestController
@DeptRequire
@RequestMapping("/api/hourly-wages")
public class HourlyWageController {

    private final HourlyWageService hourlyWageService;

    public HourlyWageController(HourlyWageService hourlyWageService) {
        this.hourlyWageService = hourlyWageService;
    }

    @RequirePermission("HOURLY_WAGE:READ")
    @Operation(summary = "計算老師時薪", description = "依老師、學生、formal、課程計算這堂課的老師時薪（基本費 + 加薪規則）")
    @PostMapping(value = "/calculate",
        consumes = MediaType.APPLICATION_JSON_VALUE,
        produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<BigDecimal>> calculate(
        @Valid @RequestBody HourlyWageCalculateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(hourlyWageService.calculate(request)));
    }

    @RequirePermission("HOURLY_WAGE:READ")
    @PostMapping(value = "/calculate/detail", consumes = MediaType.APPLICATION_JSON_VALUE,
        produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<HourlyWageService.WageDetail>> calculateDetail(
        @Valid @RequestBody HourlyWageCalculateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(hourlyWageService.calculateDetail(request)));
    }
}
