package com.neo_morpheus.template_backend.app.RaiseRule;

import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleCreateModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleUpdateModal;
import com.neo_morpheus.template_backend.app.RaiseRule.Domain.Dto.RaiseRuleViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Raise Rule", description = "加薪規則 CRUD APIs")
@RestController
@RequestMapping("/api/raise-rules")
public class RaiseRuleController {

    private final RaiseRuleService raiseRuleService;

    public RaiseRuleController(RaiseRuleService raiseRuleService) {
        this.raiseRuleService = raiseRuleService;
    }

    @RequirePermission("RAISE_RULE:CREATE")
    @Operation(summary = "建立加薪規則", description = "建立一筆加薪規則；條件欄位皆可選填，未填視為「不限」（None）")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<RaiseRuleViewModal>> create(
        @Valid @RequestBody RaiseRuleCreateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(raiseRuleService.create(request)));
    }

    @RequirePermission("RAISE_RULE:READ")
    @Operation(summary = "取得單筆加薪規則", description = "依 ID 取得加薪規則")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<RaiseRuleViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(raiseRuleService.get(id)));
    }

    @RequirePermission("RAISE_RULE:READ")
    @Operation(summary = "列表查詢加薪規則", description = "分頁查詢，可依各條件欄位過濾")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<RaiseRuleViewModal>>> list(
        @RequestParam(required = false) UUID teacherId,
        @RequestParam(required = false) UUID studentId,
        @RequestParam(required = false) String formal,
        @RequestParam(required = false) UUID teacherLevelId,
        @RequestParam(required = false) UUID subjectId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(
            raiseRuleService.list(teacherId, studentId, formal, teacherLevelId, subjectId, pageable)
        ));
    }

    @RequirePermission("RAISE_RULE:UPDATE")
    @Operation(summary = "更新加薪規則", description = "依 ID 更新；條件欄位若改回 null 表示「不限」")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<RaiseRuleViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody RaiseRuleUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(raiseRuleService.update(id, request)));
    }

    @RequirePermission("RAISE_RULE:DELETE")
    @Operation(summary = "刪除加薪規則", description = "依 ID 軟刪除")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        raiseRuleService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
