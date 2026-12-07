package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "learning_milestone",
    uniqueConstraints = @UniqueConstraint(name = "uk_learning_milestone_user_key", columnNames = {"user_id", "milestone_key"})
)
public class LearningMilestoneEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "milestone_key", nullable = false, length = 60)
    private String milestoneKey;

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType = "concept";

    @Column(name = "stage", nullable = false, length = 30)
    private String stage = "not-started";

    @Column(name = "saved", nullable = false)
    private boolean saved;

    @Column(name = "watched", nullable = false)
    private boolean watched;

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
    public String getMilestoneKey() { return milestoneKey; }
    public void setMilestoneKey(String milestoneKey) { this.milestoneKey = milestoneKey; }
    public String getSourceType() { return sourceType; }
    public void setSourceType(String sourceType) { this.sourceType = sourceType; }
    public String getStage() { return stage; }
    public void setStage(String stage) { this.stage = stage; }
    public boolean isSaved() { return saved; }
    public void setSaved(boolean saved) { this.saved = saved; }
    public boolean isWatched() { return watched; }
    public void setWatched(boolean watched) { this.watched = watched; }
}
