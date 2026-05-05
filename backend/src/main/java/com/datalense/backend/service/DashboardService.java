package com.datalense.backend.service;

import com.datalense.backend.dto.DashboardRequest;
import com.datalense.backend.dto.DashboardResponse;
import com.datalense.backend.dto.DashboardVisualDto;
import com.datalense.backend.model.DashboardEntity;
import com.datalense.backend.model.DashboardVisual;
import com.datalense.backend.repository.DashboardRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class DashboardService {

    private final DashboardRepository dashboardRepository;

    public DashboardService(DashboardRepository dashboardRepository) {
        this.dashboardRepository = dashboardRepository;
    }

    @Transactional(readOnly = true)
    public List<DashboardResponse> list(String query, String category) {
        List<DashboardEntity> entities;
        if (query != null && !query.isBlank()) {
            entities = dashboardRepository.search(query.trim());
        } else if (category != null && !category.isBlank()) {
            entities = dashboardRepository.findByCategoryIgnoreCaseOrderByUpdatedAtDesc(category.trim());
        } else {
            entities = dashboardRepository.findAllByOrderByUpdatedAtDesc();
        }
        return entities.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public DashboardResponse getById(UUID id) {
        DashboardEntity entity = findEntityOrThrow(id);
        return toResponse(entity);
    }

    @Transactional
    public DashboardResponse create(DashboardRequest request) {
        DashboardEntity entity = new DashboardEntity();
        applyRequest(entity, request);
        if (entity.getVisuals().isEmpty()) {
            entity.replaceVisuals(buildDefaultSuperstoreVisuals());
        }
        DashboardEntity saved = dashboardRepository.save(entity);
        return toResponse(saved);
    }

    @Transactional
    public DashboardResponse update(UUID id, DashboardRequest request) {
        DashboardEntity entity = findEntityOrThrow(id);
        applyRequest(entity, request);
        DashboardEntity saved = dashboardRepository.save(entity);
        return toResponse(saved);
    }

    @Transactional
    public void delete(UUID id) {
        DashboardEntity entity = findEntityOrThrow(id);
        dashboardRepository.delete(entity);
    }

    @Transactional
    public DashboardResponse incrementViews(UUID id) {
        DashboardEntity entity = findEntityOrThrow(id);
        entity.setViewsCount(entity.getViewsCount() + 1);
        return toResponse(dashboardRepository.save(entity));
    }

    @Transactional
    public DashboardResponse incrementLikes(UUID id) {
        DashboardEntity entity = findEntityOrThrow(id);
        entity.setLikesCount(entity.getLikesCount() + 1);
        return toResponse(dashboardRepository.save(entity));
    }

    private DashboardEntity findEntityOrThrow(UUID id) {
        return dashboardRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Dashboard not found: " + id
                ));
    }

    private void applyRequest(DashboardEntity entity, DashboardRequest request) {
        if (request.title() != null && !request.title().isBlank()) {
            entity.setTitle(request.title().trim());
        } else if (entity.getTitle() == null || entity.getTitle().isBlank()) {
            entity.setTitle("Super Sample Superstore Dashboard");
        }

        if (request.author() != null && !request.author().isBlank()) {
            entity.setAuthor(request.author().trim());
        }
        if (request.description() != null) {
            entity.setDescription(request.description());
        }
        if (request.dataSourceName() != null && !request.dataSourceName().isBlank()) {
            entity.setDataSourceName(request.dataSourceName().trim());
        }
        if (request.category() != null && !request.category().isBlank()) {
            entity.setCategory(request.category().trim());
        }
        if (request.defaultTab() != null && !request.defaultTab().isBlank()) {
            entity.setDefaultTab(request.defaultTab().trim().toUpperCase());
        }
        if (request.visualConfigJson() != null) {
            entity.setVisualConfigJson(request.visualConfigJson());
        }
        if (request.insightsJson() != null) {
            entity.setInsightsJson(request.insightsJson());
        }
        if (request.datasetJson() != null) {
            entity.setDatasetJson(request.datasetJson());
        }

        if (request.visuals() != null) {
            List<DashboardVisual> mapped = new ArrayList<>();
            int idx = 0;
            for (DashboardVisualDto dto : request.visuals()) {
                DashboardVisual visual = new DashboardVisual();
                visual.setVisualKey(dto.visualKey() != null ? dto.visualKey() : "visual-" + idx);
                visual.setTitle(dto.title() != null ? dto.title() : "Visual " + (idx + 1));
                visual.setVisualType(dto.visualType() != null ? dto.visualType() : "kpi");
                visual.setTabName(dto.tabName() != null ? dto.tabName() : "DESCRIPTIVE");
                visual.setConfigJson(dto.configJson() != null ? dto.configJson() : "{}");
                visual.setSortOrder(dto.sortOrder());
                mapped.add(visual);
                idx++;
            }
            entity.replaceVisuals(mapped);
        }
    }

    private List<DashboardVisual> buildDefaultSuperstoreVisuals() {
        return List.of(
                createVisual("kpi-sales", "Sales KPI & Trend", "kpi-trend", "DESCRIPTIVE", "{\"metric\":\"sales\"}", 0),
                createVisual("kpi-profit-ratio", "Profit Ratio KPI & Trend", "kpi-trend", "DESCRIPTIVE", "{\"metric\":\"profitRatio\"}", 1),
                createVisual("kpi-avg-ship-days", "Avg Days to Ship KPI & Trend", "kpi-trend", "DESCRIPTIVE", "{\"metric\":\"avgDaysToShip\"}", 2),
                createVisual("region-selector", "Region Selector Maps", "region-map-strip", "DESCRIPTIVE", "{}", 3),
                createVisual("prescriptive-state-map", "State Performance Map", "state-choropleth", "PRESCRIPTIVE", "{}", 4),
                createVisual("prescriptive-scatter", "Breakdown Bubble Scatter", "bubble-scatter", "PRESCRIPTIVE", "{\"xAxis\":\"discount\",\"yAxis\":\"sales\",\"breakdown\":\"Sub-Category\"}", 5),
                createVisual("annotations-editor", "Insight Annotations", "annotations", "ANNOTATIONS", "{}", 6)
        );
    }

    private DashboardVisual createVisual(
            String key,
            String title,
            String type,
            String tab,
            String configJson,
            int order
    ) {
        DashboardVisual visual = new DashboardVisual();
        visual.setVisualKey(key);
        visual.setTitle(title);
        visual.setVisualType(type);
        visual.setTabName(tab);
        visual.setConfigJson(configJson);
        visual.setSortOrder(order);
        return visual;
    }

    private DashboardResponse toResponse(DashboardEntity entity) {
        List<DashboardVisualDto> visualDtos = entity.getVisuals().stream()
                .map(v -> new DashboardVisualDto(
                        v.getId(),
                        v.getVisualKey(),
                        v.getTitle(),
                        v.getVisualType(),
                        v.getTabName(),
                        v.getConfigJson(),
                        v.getSortOrder()
                ))
                .toList();

        return new DashboardResponse(
                entity.getId(),
                entity.getTitle(),
                entity.getAuthor(),
                entity.getDescription(),
                entity.getDataSourceName(),
                entity.getCategory(),
                entity.getDefaultTab(),
                entity.getVisualConfigJson(),
                entity.getInsightsJson(),
                entity.getDatasetJson(),
                entity.getViewsCount(),
                entity.getLikesCount(),
                entity.getCreatedAt(),
                entity.getUpdatedAt(),
                visualDtos
        );
    }
}
