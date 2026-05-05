package com.datalense.backend.model;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "dashboard_visuals")
public class DashboardVisual {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "dashboard_id", nullable = false)
    private DashboardEntity dashboard;

    @Column(name = "visual_key", nullable = false, length = 100)
    private String visualKey;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(name = "visual_type", nullable = false, length = 60)
    private String visualType;

    @Column(name = "tab_name", nullable = false, length = 40)
    private String tabName;

    @Column(name = "config_json", columnDefinition = "TEXT")
    private String configJson = "{}";

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public DashboardEntity getDashboard() {
        return dashboard;
    }

    public void setDashboard(DashboardEntity dashboard) {
        this.dashboard = dashboard;
    }

    public String getVisualKey() {
        return visualKey;
    }

    public void setVisualKey(String visualKey) {
        this.visualKey = visualKey;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getVisualType() {
        return visualType;
    }

    public void setVisualType(String visualType) {
        this.visualType = visualType;
    }

    public String getTabName() {
        return tabName;
    }

    public void setTabName(String tabName) {
        this.tabName = tabName;
    }

    public String getConfigJson() {
        return configJson;
    }

    public void setConfigJson(String configJson) {
        this.configJson = configJson;
    }

    public int getSortOrder() {
        return sortOrder;
    }

    public void setSortOrder(int sortOrder) {
        this.sortOrder = sortOrder;
    }
}
