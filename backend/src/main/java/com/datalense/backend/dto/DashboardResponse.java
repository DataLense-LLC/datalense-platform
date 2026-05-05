package com.datalense.backend.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DashboardResponse(
        UUID id,
        String title,
        String author,
        String description,
        String dataSourceName,
        String category,
        String defaultTab,
        String visualConfigJson,
        String insightsJson,
        String datasetJson,
        int viewsCount,
        int likesCount,
        Instant createdAt,
        Instant updatedAt,
        List<DashboardVisualDto> visuals
) {
}
