package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BrowserActivityRepository extends JpaRepository<BrowserActivityEntity, Long> {
    List<BrowserActivityEntity> findAllByUserId(Long userId);
    Optional<BrowserActivityEntity> findByUserIdAndEntryUuid(Long userId, String entryUuid);
}
