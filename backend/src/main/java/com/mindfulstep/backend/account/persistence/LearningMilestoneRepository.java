package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LearningMilestoneRepository extends JpaRepository<LearningMilestoneEntity, Long> {
    List<LearningMilestoneEntity> findAllByUserId(Long userId);
    Optional<LearningMilestoneEntity> findByUserIdAndMilestoneKey(Long userId, String milestoneKey);
}
