package com.mindfulstep.backend.account.persistence;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DetoxPlanRepository extends JpaRepository<DetoxPlanEntity, Long> {
    Optional<DetoxPlanEntity> findByUserId(Long userId);
}
