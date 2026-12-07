package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "detox_plan")
public class DetoxPlanEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(name = "daily_target_minutes", nullable = false)
    private int dailyTargetMinutes = 30;

    @Column(name = "recommendation_status", nullable = false, length = 20)
    private String recommendationStatus = "pending";

    @Column(name = "step_targets_text", length = 100)
    private String stepTargetsText;

    @Column(name = "completed_steps_text", length = 100)
    private String completedStepsText;

    @Column(name = "paused", nullable = false)
    private boolean paused;

    @Column(name = "reschedules_text", columnDefinition = "TEXT")
    private String reschedulesText;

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
    public int getDailyTargetMinutes() { return dailyTargetMinutes; }
    public void setDailyTargetMinutes(int dailyTargetMinutes) { this.dailyTargetMinutes = dailyTargetMinutes; }
    public String getRecommendationStatus() { return recommendationStatus; }
    public void setRecommendationStatus(String recommendationStatus) { this.recommendationStatus = recommendationStatus; }
    public String getStepTargetsText() { return stepTargetsText; }
    public void setStepTargetsText(String stepTargetsText) { this.stepTargetsText = stepTargetsText; }
    public String getCompletedStepsText() { return completedStepsText; }
    public void setCompletedStepsText(String completedStepsText) { this.completedStepsText = completedStepsText; }
    public boolean isPaused() { return paused; }
    public void setPaused(boolean paused) { this.paused = paused; }
    public String getReschedulesText() { return reschedulesText; }
    public void setReschedulesText(String reschedulesText) { this.reschedulesText = reschedulesText; }
}
