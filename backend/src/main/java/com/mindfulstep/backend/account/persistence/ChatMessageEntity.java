package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "chat_message",
    uniqueConstraints = @UniqueConstraint(name = "uk_chat_message_conv_uuid", columnNames = {"conversation_id", "message_uuid"})
)
public class ChatMessageEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "conversation_id", nullable = false)
    private Long conversationId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "message_uuid", nullable = false, length = 64)
    private String messageUuid;

    @Column(name = "role", nullable = false, length = 20)
    private String role;

    @Column(name = "content", nullable = false, length = 500)
    private String content;

    @Column(name = "intent", length = 30)
    private String intent;

    @Column(name = "topic", length = 120)
    private String topic;

    @Column(name = "hearted", nullable = false)
    private boolean hearted;

    @Column(name = "action_id", length = 40)
    private String actionId;

    @Column(name = "subject", length = 160)
    private String subject;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.sentAt == null) this.sentAt = now;
        this.createdAt = now;
    }

    public Long getId() { return id; }
    public Long getConversationId() { return conversationId; }
    public void setConversationId(Long conversationId) { this.conversationId = conversationId; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getMessageUuid() { return messageUuid; }
    public void setMessageUuid(String messageUuid) { this.messageUuid = messageUuid; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public String getIntent() { return intent; }
    public void setIntent(String intent) { this.intent = intent; }
    public String getTopic() { return topic; }
    public void setTopic(String topic) { this.topic = topic; }
    public boolean isHearted() { return hearted; }
    public void setHearted(boolean hearted) { this.hearted = hearted; }
    public String getActionId() { return actionId; }
    public void setActionId(String actionId) { this.actionId = actionId; }
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    public Instant getSentAt() { return sentAt; }
    public void setSentAt(Instant sentAt) { this.sentAt = sentAt; }
}
