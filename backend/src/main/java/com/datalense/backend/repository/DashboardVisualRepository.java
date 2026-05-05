package com.datalense.backend.repository;

import com.datalense.backend.model.DashboardVisual;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DashboardVisualRepository extends JpaRepository<DashboardVisual, UUID> {

    List<DashboardVisual> findByDashboardIdOrderBySortOrderAsc(UUID dashboardId);
}
