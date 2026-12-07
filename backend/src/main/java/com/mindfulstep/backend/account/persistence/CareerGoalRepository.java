package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CareerGoalRepository extends JpaRepository<CareerGoalEntity, Long> {
    List<CareerGoalEntity> findAllByUserId(Long userId);
    Optional<CareerGoalEntity> findByUserIdAndCareerPath(Long userId, String careerPath);
}
