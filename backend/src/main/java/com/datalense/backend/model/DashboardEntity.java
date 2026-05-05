package com.datalense.backend.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "dashboards")
public class DashboardEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, length = 120)
    private String author = "DataLense User";

    @Column(length = 1000)
    private String description = "";

    @Column(name = "data_source_name", nullable = false, length = 200)
    private String dataSourceName = "sample_-_superstore";

    @Column(nullable = false, length = 80)
    private String category = "Business Dashboards";

    @Column(name = "default_tab", nullable = false, length = 40)
    private String defaultTab = "DESCRIPTIVE";

    @Column(name = "visual_config_json", columnDefinition = "TEXT")
    private String visualConfigJson = "{}";

    @Column(name = "insights_json", columnDefinition = "TEXT")
    private String insightsJson = "[]";

    @Column(name = "dataset_json", columnDefinition = "TEXT")
    private String datasetJson;

    @Column(name = "views_count", nullable = false)
    private int viewsCount = 0;

    @Column(name = "likes_count", nullable = false)
    private int likesCount = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @OneToMany(mappedBy = "dashboard", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("sortOrder ASC")
    private List<DashboardVisual> visuals = new ArrayList<>();

    @PrePersist
    public void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public void replaceVisuals(List<DashboardVisual> nextVisuals) {
        this.visuals.clear();
        if (nextVisuals != null) {
            for (DashboardVisual visual : nextVisuals) {
                visual.setDashboard(this);
                this.visuals.add(visual);
            }
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getAuthor() {
        return author;
    }

    public void setAuthor(String author) {
        this.author = author;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getDataSourceName() {
        return dataSourceName;
    }

    public void setDataSourceName(String dataSourceName) {
        this.dataSourceName = dataSourceName;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getDefaultTab() {
        return defaultTab;
    }

    public void setDefaultTab(String defaultTab) {
        this.defaultTab = defaultTab;
    }

    public String getVisualConfigJson() {
        return visualConfigJson;
    }

    public void setVisualConfigJson(String visualConfigJson) {
        this.visualConfigJson = visualConfigJson;
    }

    public String getInsightsJson() {
        return insightsJson;
    }

    public void setInsightsJson(String insightsJson) {
        this.insightsJson = insightsJson;
    }

    public String getDatasetJson() {
        return datasetJson;
    }

    public void setDatasetJson(String datasetJson) {
        this.datasetJson = datasetJson;
    }

    public int getViewsCount() {
        return viewsCount;
    }

    public void setViewsCount(int viewsCount) {
        this.viewsCount = viewsCount;
    }

    public int getLikesCount() {
        return likesCount;
    }

    public void setLikesCount(int likesCount) {
        this.likesCount = likesCount;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public List<DashboardVisual> getVisuals() {
        return visuals;
    }

    public void setVisuals(List<DashboardVisual> visuals) {
        this.visuals = visuals;
    }
}
