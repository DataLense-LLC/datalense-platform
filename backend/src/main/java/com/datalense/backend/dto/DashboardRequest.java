package com.datalense.backend.dto;

import java.util.List;

public record DashboardRequest(
        String title,
        String author,
        String description,
        String dataSourceName,
        String category,
        String defaultTab,
        String visualConfigJson,
        String insightsJson,
        String datasetJson,
        List<DashboardVisualDto> visuals
) {
}
