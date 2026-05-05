package com.datalense.backend.repository;

import com.datalense.backend.model.DashboardEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface DashboardRepository extends JpaRepository<DashboardEntity, UUID> {

    List<DashboardEntity> findAllByOrderByUpdatedAtDesc();

    List<DashboardEntity> findByCategoryIgnoreCaseOrderByUpdatedAtDesc(String category);

    @Query("""
            SELECT d FROM DashboardEntity d
            WHERE LOWER(d.title) LIKE LOWER(CONCAT('%', :query, '%'))
               OR LOWER(d.author) LIKE LOWER(CONCAT('%', :query, '%'))
               OR LOWER(d.dataSourceName) LIKE LOWER(CONCAT('%', :query, '%'))
               OR LOWER(d.category) LIKE LOWER(CONCAT('%', :query, '%'))
            ORDER BY d.updatedAt DESC
            """)
    List<DashboardEntity> search(@Param("query") String query);
}
