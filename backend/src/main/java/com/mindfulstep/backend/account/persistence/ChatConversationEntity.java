package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "chat_conversation",
    uniqueConstraints = @UniqueConstraint(name = "uk_chat_conversation_user_thread", columnNames = {"user_id", "thread_uuid"})
)
public class ChatConversationEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "thread_uuid", nullable = false, length = 64)
    private String threadUuid;

    @Column(name = "channel", nullable = false, length = 20)
    private String channel;

    @Column(name = "title", nullable = false, length = 100)
    private String title;

    @Column(name = "avatar", nullable = false, length = 20)
    private String avatar = "sprout";

    @Column(name = "revision", nullable = false)
    private long revision;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getThreadUuid() { return threadUuid; }
    public void setThreadUuid(String threadUuid) { this.threadUuid = threadUuid; }
    public String getChannel() { return channel; }
    public void setChannel(String channel) { this.channel = channel; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getAvatar() { return avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar; }
    public long getRevision() { return revision; }
    public void setRevision(long revision) { this.revision = revision; }
}
