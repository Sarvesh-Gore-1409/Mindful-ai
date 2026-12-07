package com.mindfulstep.backend.account.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatMessageRepository extends JpaRepository<ChatMessageEntity, Long> {
    List<ChatMessageEntity> findAllByUserIdAndConversationIdOrderBySentAtAsc(Long userId, Long conversationId);
    Optional<ChatMessageEntity> findByConversationIdAndMessageUuid(Long conversationId, String messageUuid);
}
