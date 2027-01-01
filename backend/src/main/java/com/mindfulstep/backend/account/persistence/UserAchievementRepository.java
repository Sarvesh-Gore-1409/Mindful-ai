package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserAchievementRepository extends JpaRepository<UserAchievementEntity, Long> {
    List<UserAchievementEntity> findAllByUserId(Long userId);
    Optional<UserAchievementEntity> findByUserIdAndAchievementCode(Long userId, String achievementCode);
}
