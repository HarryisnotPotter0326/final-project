package com.neo_morpheus.template_backend.app.NumbersOfWeek;

import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekCreateModal;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekUpdateModal;
import com.neo_morpheus.template_backend.app.NumbersOfWeek.Domain.Dto.NumbersOfWeekViewModal;
import com.neo_morpheus.template_backend.common.Annotation.Permission.RequirePermission;
import com.neo_morpheus.template_backend.common.ApiResponse;
import com.neo_morpheus.template_backend.common.SelectionView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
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

@Tag(name = "NumbersOfWeek", description = "Numbers of week CRUD APIs")
@RestController
@RequestMapping("/api/numbers-of-week")
public class NumbersOfWeekController {

    private final NumbersOfWeekService numbersOfWeekService;

    public NumbersOfWeekController(NumbersOfWeekService numbersOfWeekService) {
        this.numbersOfWeekService = numbersOfWeekService;
    }

    @RequirePermission("NUMBERS_OF_WEEK:CREATE")
    @Operation(summary = "Create numbers of week", description = "Create a new numbers of week")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<NumbersOfWeekViewModal>> create(
        @Valid @RequestBody NumbersOfWeekCreateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(numbersOfWeekService.create(request)));
    }

    @RequirePermission("NUMBERS_OF_WEEK:READ")
    @Operation(summary = "Get numbers of week", description = "Get numbers of week by id")
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<NumbersOfWeekViewModal>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(numbersOfWeekService.get(id)));
    }

    @RequirePermission("NUMBERS_OF_WEEK:READ")
    @Operation(summary = "List numbers of week", description = "List numbers of week with pagination")
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Page<NumbersOfWeekViewModal>>> list(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) String comment,
        @RequestParam(required = false) LocalDateTime createdAt,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "ASC") String direction
    ) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction), sortBy);
        PageRequest pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(numbersOfWeekService.list(name, comment, createdAt, pageable)));
    }

    @RequirePermission("NUMBERS_OF_WEEK:READ")
    @Operation(summary = "Get numbers of week value map", description = "Get numbers of week map (id, value)")
    @GetMapping(value = "/value", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Map<UUID, String>>> getValueMap() {
        return ResponseEntity.ok(ApiResponse.success(numbersOfWeekService.getValueMap()));
    }

    @RequirePermission("NUMBERS_OF_WEEK:READ")
    @Operation(summary = "List numbers of week selections", description = "List numbers of week selections (id, name)")
    @GetMapping(value = "/selections", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<SelectionView>>> listSelections() {
        return ResponseEntity.ok(ApiResponse.success(numbersOfWeekService.listSelections()));
    }

    @RequirePermission("NUMBERS_OF_WEEK:UPDATE")
    @Operation(summary = "Update numbers of week", description = "Update numbers of week by id")
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<NumbersOfWeekViewModal>> update(
        @PathVariable UUID id,
        @Valid @RequestBody NumbersOfWeekUpdateModal request
    ) {
        return ResponseEntity.ok(ApiResponse.success(numbersOfWeekService.update(id, request)));
    }

    @RequirePermission("NUMBERS_OF_WEEK:DELETE")
    @Operation(summary = "Delete numbers of week", description = "Delete numbers of week by id")
    @DeleteMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        numbersOfWeekService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
