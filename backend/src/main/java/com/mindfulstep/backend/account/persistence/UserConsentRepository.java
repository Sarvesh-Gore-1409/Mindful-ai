package com.mindfulstep.backend.account.persistence;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserConsentRepository extends JpaRepository<UserConsentEntity, Long> {
    Optional<UserConsentEntity> findByUserId(Long userId);
}
