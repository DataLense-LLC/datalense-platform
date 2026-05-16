package com.datalense.backend.repository;

import com.datalense.backend.model.AuthSessionEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuthSessionRepository extends JpaRepository<AuthSessionEntity, UUID> {
    Optional<AuthSessionEntity> findByToken(String token);

    void deleteByToken(String token);
}
