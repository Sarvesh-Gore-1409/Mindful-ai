package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface XpTransactionRepository extends JpaRepository<XpTransactionEntity, Long> {
    List<XpTransactionEntity> findAllByUserId(Long userId);
    Optional<XpTransactionEntity> findByUserIdAndEventKey(Long userId, String eventKey);
}
