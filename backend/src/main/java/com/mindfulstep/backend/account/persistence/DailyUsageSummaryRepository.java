package com.mindfulstep.backend.account.persistence;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DailyUsageSummaryRepository extends JpaRepository<DailyUsageSummaryEntity, Long> {
    List<DailyUsageSummaryEntity> findAllByUserId(Long userId);
    Optional<DailyUsageSummaryEntity> findByUserIdAndSummaryDate(Long userId, LocalDate summaryDate);
}
