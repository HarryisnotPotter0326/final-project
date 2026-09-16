package com.neo_morpheus.template_backend.app.Statistic;

import com.neo_morpheus.template_backend.app.Statistic.Domain.Dto.StatisticViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptRequire;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Statistic", description = "Statistic APIs")
@RestController
@DeptRequire
@RequestMapping("/api/statistic")
public class StatisticController {

    private final StatisticService statisticService;

    public StatisticController(StatisticService statisticService) {
        this.statisticService = statisticService;
    }

    @RequirePermission("STATISTIC:READ")
    @Operation(summary = "Get statistic dashboard data", description = "Get dashboard summary and rolling 12-month chart data")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<StatisticViewModal>> get() {
        return ResponseEntity.ok(ApiResponse.success(statisticService.get()));
    }
}
