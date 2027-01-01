package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TimetableActivityRepository extends JpaRepository<TimetableActivityEntity, Long> {
    List<TimetableActivityEntity> findAllByUserId(Long userId);
    Optional<TimetableActivityEntity> findByUserIdAndEntryKey(Long userId, String entryKey);
    void deleteByUserIdAndEntryKeyStartingWith(Long userId, String prefix);
}
