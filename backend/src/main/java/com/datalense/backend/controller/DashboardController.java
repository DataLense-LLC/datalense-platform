package com.datalense.backend.controller;

import com.datalense.backend.dto.DashboardRequest;
import com.datalense.backend.dto.DashboardResponse;
import com.datalense.backend.service.DashboardService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/dashboards")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping
    public List<DashboardResponse> listDashboards(
            @RequestParam(value = "q", required = false) String query,
            @RequestParam(value = "category", required = false) String category
    ) {
        return dashboardService.list(query, category);
    }

    @GetMapping("/{id}")
    public DashboardResponse getDashboard(@PathVariable UUID id) {
        return dashboardService.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DashboardResponse createDashboard(@RequestBody DashboardRequest request) {
        return dashboardService.create(request);
    }

    @PutMapping("/{id}")
    public DashboardResponse updateDashboard(
            @PathVariable UUID id,
            @RequestBody DashboardRequest request
    ) {
        return dashboardService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDashboard(@PathVariable UUID id) {
        dashboardService.delete(id);
    }

    @PostMapping("/{id}/view")
    public DashboardResponse incrementViews(@PathVariable UUID id) {
        return dashboardService.incrementViews(id);
    }

    @PostMapping("/{id}/like")
    public DashboardResponse incrementLikes(@PathVariable UUID id) {
        return dashboardService.incrementLikes(id);
    }
}
