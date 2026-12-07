package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatConversationRepository extends JpaRepository<ChatConversationEntity, Long> {
    List<ChatConversationEntity> findAllByUserId(Long userId);
    Optional<ChatConversationEntity> findByUserIdAndThreadUuid(Long userId, String threadUuid);
}
