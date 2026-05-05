package com.datalense.backend.dto;

import java.util.UUID;

public record DashboardVisualDto(
        UUID id,
        String visualKey,
        String title,
        String visualType,
        String tabName,
        String configJson,
        int sortOrder
) {
}
