package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FocusSessionRepository extends JpaRepository<FocusSessionEntity, Long> {
    List<FocusSessionEntity> findAllByUserId(Long userId);
    Optional<FocusSessionEntity> findByUserIdAndSessionKey(Long userId, String sessionKey);
}
