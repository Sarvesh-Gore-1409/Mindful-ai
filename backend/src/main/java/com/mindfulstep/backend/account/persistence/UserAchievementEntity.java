package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "user_achievement",
    uniqueConstraints = @UniqueConstraint(name = "uk_user_achievement_user_code", columnNames = {"user_id", "achievement_code"})
)
public class UserAchievementEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "achievement_code", nullable = false, length = 60)
    private String achievementCode;

    @Column(name = "title", nullable = false, length = 100)
    private String title;

    @Column(name = "unlocked_at", nullable = false)
    private Instant unlockedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.unlockedAt == null) this.unlockedAt = now;
        this.createdAt = now;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getAchievementCode() { return achievementCode; }
    public void setAchievementCode(String achievementCode) { this.achievementCode = achievementCode; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Instant getUnlockedAt() { return unlockedAt; }
    public void setUnlockedAt(Instant unlockedAt) { this.unlockedAt = unlockedAt; }
}
