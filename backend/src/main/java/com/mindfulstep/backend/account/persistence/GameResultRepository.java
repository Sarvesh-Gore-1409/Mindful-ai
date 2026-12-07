package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GameResultRepository extends JpaRepository<GameResultEntity, Long> {
    List<GameResultEntity> findAllByUserId(Long userId);
    Optional<GameResultEntity> findByUserIdAndGameName(Long userId, String gameName);
}
